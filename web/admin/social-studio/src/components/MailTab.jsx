import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  FormControlLabel,
  Grid,
  IconButton,
  InputLabel,
  List,
  ListItemButton,
  ListItemText,
  MenuItem,
  Paper,
  Select,
  Stack,
  Switch,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography
} from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import CheckCircleOutlinedIcon from '@mui/icons-material/CheckCircleOutlined'
import CloseIcon from '@mui/icons-material/Close'
import CodeOutlinedIcon from '@mui/icons-material/CodeOutlined'
import ContentCopyOutlinedIcon from '@mui/icons-material/ContentCopyOutlined'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import ErrorOutlinedIcon from '@mui/icons-material/ErrorOutlined'
import ForwardToInboxOutlinedIcon from '@mui/icons-material/ForwardToInboxOutlined'
import InboxOutlinedIcon from '@mui/icons-material/InboxOutlined'
import MailOutlinedIcon from '@mui/icons-material/MailOutlined'
import MarkEmailReadOutlinedIcon from '@mui/icons-material/MarkEmailReadOutlined'
import RefreshIcon from '@mui/icons-material/Refresh'
import ReplyIcon from '@mui/icons-material/Reply'
import SendOutlinedIcon from '@mui/icons-material/SendOutlined'
import SyncIcon from '@mui/icons-material/Sync'
import TextSnippetOutlinedIcon from '@mui/icons-material/TextSnippetOutlined'
import WarningAmberIcon from '@mui/icons-material/WarningAmber'
import {
  deleteMailAlias,
  fetchMailMessage,
  sendMail,
  sendTestForwardMail,
  syncInboundMail,
  upsertMailAlias
} from '../api'
import { copyToClipboard, formatTrtDateTime } from '../constants'

const PRIMARY_ALIAS_ADDRESS = 'info@pinsetmantar.com'
const READY_ALIAS_ORDER = [
  'info@pinsetmantar.com',
  'can@pinsetmantar.com',
  'dogac@pinsetmantar.com',
  'sude@pinsetmantar.com'
]

const STATUS_META = {
  forwarded: { label: 'Yönlendirildi', color: 'success' },
  delivered: { label: 'İletildi', color: 'success' },
  sent: { label: 'Gönderildi', color: 'primary' },
  received: { label: 'Alındı', color: 'info' },
  inbound: { label: 'Alındı', color: 'info' },
  opened: { label: 'Açıldı', color: 'success' },
  clicked: { label: 'Tıklandı', color: 'success' },
  delayed: { label: 'Gecikti', color: 'warning' },
  complained: { label: 'Şikâyet', color: 'error' },
  bounced: { label: 'Geri Döndü', color: 'error' },
  failed: { label: 'Hata', color: 'error' },
  error: { label: 'Hata', color: 'error' },
  suppressed: { label: 'Engellendi', color: 'warning' }
}

function getStatusMeta(status) {
  const key = String(status || '').trim().toLowerCase()
  if (STATUS_META[key]) return STATUS_META[key]
  if (!key) return { label: 'Bilinmiyor', color: 'default' }
  return { label: status, color: 'default' }
}

function extractEmailAddress(value) {
  const raw = String(value || '').trim()
  const match = raw.match(/<([^>]+)>/)
  return (match ? match[1] : raw).trim()
}

function formatToList(toEmails) {
  if (Array.isArray(toEmails)) return toEmails.filter(Boolean).join(', ')
  return String(toEmails || '').trim()
}

function buildQuotedReplyText(message) {
  const sender = message?.from_email || 'Bilinmeyen gönderici'
  const dateLabel = formatTrtDateTime(message?.created_at || message?.last_event_at)
  const rawText = String(message?.body_text || '').trim()
  const lines = rawText
    ? rawText.split('\n').slice(0, 12).map((line) => `> ${line}`).join('\n')
    : ''
  const header = dateLabel
    ? `\n\n---\n${dateLabel} tarihinde ${sender} yazdı:\n`
    : `\n\n---\n${sender} yazdı:\n`
  return lines ? `${header}${lines}` : ''
}

function sortAliases(aliases) {
  const list = Array.isArray(aliases) ? [...aliases] : []
  return list.sort((a, b) => {
    const addrA = String(a?.address || '').toLowerCase()
    const addrB = String(b?.address || '').toLowerCase()
    const idxA = READY_ALIAS_ORDER.indexOf(addrA)
    const idxB = READY_ALIAS_ORDER.indexOf(addrB)
    if (idxA !== -1 && idxB !== -1) return idxA - idxB
    if (idxA !== -1) return -1
    if (idxB !== -1) return 1
    return addrA.localeCompare(addrB, 'tr')
  })
}

function createEmptyAliasDraft(defaultForwardTo = '') {
  return {
    isNew: true,
    address: '',
    display_name: '',
    role_label: '',
    forward_to: defaultForwardTo || '',
    forward_enabled: true,
    can_send: true,
    is_active: true
  }
}

export default function MailTab({
  data,
  loading,
  error,
  isOwner,
  onRefresh,
  onConfirm,
  onNotify
}) {
  const configured = data?.configured || {}
  const stats = data?.stats || { inbound: 0, forwarded: 0, outbound: 0, active_aliases: 0 }
  const aliases = useMemo(() => sortAliases(data?.aliases || []), [data?.aliases])
  const messages = useMemo(() => (Array.isArray(data?.messages) ? data.messages : []), [data?.messages])

  const [directionFilter, setDirectionFilter] = useState('all')
  const [mailboxFilter, setMailboxFilter] = useState('all')
  const [selectedId, setSelectedId] = useState(null)
  const [bodyMode, setBodyMode] = useState('text')

  const [syncing, setSyncing] = useState(false)
  const [togglingAlias, setTogglingAlias] = useState('')
  const [testingAlias, setTestingAlias] = useState('')

  const [aliasDialogOpen, setAliasDialogOpen] = useState(false)
  const [aliasDraft, setAliasDraft] = useState(() => createEmptyAliasDraft(''))
  const [aliasError, setAliasError] = useState('')
  const [savingAlias, setSavingAlias] = useState(false)

  const [composeOpen, setComposeOpen] = useState(false)
  const [composeFrom, setComposeFrom] = useState('')
  const [composeTo, setComposeTo] = useState('')
  const [composeSubject, setComposeSubject] = useState('')
  const [composeText, setComposeText] = useState('')
  const [composeInReplyTo, setComposeInReplyTo] = useState('')
  const [composeUseTemplate, setComposeUseTemplate] = useState(true)
  const [composeError, setComposeError] = useState('')
  const [sending, setSending] = useState(false)

  const sendableAliases = useMemo(() => {
    const allowed = aliases.filter((a) => a?.is_active !== false && a?.can_send !== false)
    return allowed.length ? allowed : aliases.filter((a) => a?.is_active !== false)
  }, [aliases])

  const mailboxOptions = useMemo(() => {
    const seen = new Set()
    const list = []
    for (const alias of aliases) {
      const addr = String(alias?.address || '').trim().toLowerCase()
      if (addr && !seen.has(addr)) {
        seen.add(addr)
        list.push(addr)
      }
    }
    for (const msg of messages) {
      const addr = String(msg?.mailbox_address || '').trim().toLowerCase()
      if (addr && !seen.has(addr)) {
        seen.add(addr)
        list.push(addr)
      }
    }
    return list
  }, [aliases, messages])

  const filteredMessages = useMemo(() => {
    return messages.filter((msg) => {
      if (directionFilter !== 'all' && msg.direction !== directionFilter) return false
      if (mailboxFilter !== 'all') {
        const mb = String(msg.mailbox_address || '').trim().toLowerCase()
        const from = extractEmailAddress(msg.from_email).toLowerCase()
        const toList = Array.isArray(msg.to_emails)
          ? msg.to_emails.map((e) => extractEmailAddress(e).toLowerCase())
          : [extractEmailAddress(msg.to_emails).toLowerCase()]
        if (mb !== mailboxFilter && from !== mailboxFilter && !toList.includes(mailboxFilter)) {
          return false
        }
      }
      return true
    })
  }, [messages, directionFilter, mailboxFilter])

  useEffect(() => {
    if (!filteredMessages.length) {
      setSelectedId(null)
      return
    }
    if (selectedId == null || !filteredMessages.some((m) => m.id === selectedId)) {
      setSelectedId(filteredMessages[0].id)
    }
  }, [filteredMessages, selectedId])

  const selectedSummary = useMemo(
    () => filteredMessages.find((m) => m.id === selectedId) || null,
    [filteredMessages, selectedId]
  )

  const detailQuery = useQuery({
    queryKey: ['mail-message', selectedId],
    enabled: Boolean(selectedId != null),
    queryFn: () => fetchMailMessage(selectedId),
    staleTime: 60 * 1000
  })

  const detailMessage = detailQuery.data?.message || selectedSummary
  const hasBodyText = Boolean(detailMessage?.body_text && String(detailMessage.body_text).trim())
  const hasBodyHtml = Boolean(detailMessage?.body_html && String(detailMessage.body_html).trim())

  useEffect(() => {
    if (!selectedId) return
    if (detailQuery.data?.message) {
      const m = detailQuery.data.message
      const textOk = Boolean(m.body_text && String(m.body_text).trim())
      const htmlOk = Boolean(m.body_html && String(m.body_html).trim())
      if (!textOk && htmlOk) setBodyMode('html')
      else setBodyMode('text')
    } else {
      setBodyMode('text')
    }
  }, [selectedId, detailQuery.data?.message])

  const handleCopyAddress = async (address) => {
    const ok = await copyToClipboard(address)
    onNotify?.(
      ok ? `${address} panoya kopyalandı.` : 'Adres kopyalanamadı.',
      ok ? 'success' : 'error'
    )
  }

  const handleSyncInbound = async () => {
    setSyncing(true)
    try {
      const res = await syncInboundMail()
      await onRefresh?.()
      const imported = Number(res?.synced ?? res?.imported ?? res?.count ?? 0)
      onNotify?.(
        res?.message || (imported > 0 ? `${imported} gelen ileti Resend üzerinden senkronize edildi.` : 'Resend senkronizasyonu tamamlandı.'),
        'success'
      )
    } catch (err) {
      onNotify?.(err?.message || 'Resend senkronizasyonu başarısız.', 'error')
    } finally {
      setSyncing(false)
    }
  }

  const handleToggleForward = async (alias, nextEnabled) => {
    const addr = alias.address
    setTogglingAlias(addr)
    try {
      await upsertMailAlias({
        address: addr,
        display_name: alias.display_name || '',
        role_label: alias.role_label || '',
        forward_to: alias.forward_to || configured.default_forward_to || '',
        forward_enabled: Boolean(nextEnabled),
        can_send: alias.can_send !== false,
        is_active: alias.is_active !== false
      })
      await onRefresh?.()
      onNotify?.(
        `${addr} yönlendirmesi ${nextEnabled ? 'açıldı' : 'kapatıldı'}.`,
        'success'
      )
    } catch (err) {
      onNotify?.(err?.message || 'Yönlendirme ayarı güncellenemedi.', 'error')
    } finally {
      setTogglingAlias('')
    }
  }

  const handleTestForward = async (alias) => {
    const addr = alias.address
    setTestingAlias(addr)
    try {
      const res = await sendTestForwardMail(addr)
      await onRefresh?.()
      onNotify?.(
        res?.message || `${addr} için test yönlendirme iletisi gönderildi.`,
        'success'
      )
    } catch (err) {
      onNotify?.(err?.message || 'Test yönlendirmesi gönderilemedi.', 'error')
    } finally {
      setTestingAlias('')
    }
  }

  const handleOpenNewAlias = () => {
    setAliasError('')
    setAliasDraft(createEmptyAliasDraft(configured.default_forward_to || ''))
    setAliasDialogOpen(true)
  }

  const handleOpenEditAlias = (alias) => {
    setAliasError('')
    setAliasDraft({
      isNew: false,
      address: alias.address || '',
      display_name: alias.display_name || '',
      role_label: alias.role_label || '',
      forward_to: alias.forward_to || '',
      forward_enabled: alias.forward_enabled !== false,
      can_send: alias.can_send !== false,
      is_active: alias.is_active !== false
    })
    setAliasDialogOpen(true)
  }

  const handleSaveAlias = async (e) => {
    e.preventDefault()
    setAliasError('')
    const addr = aliasDraft.address.trim().toLowerCase()
    if (!addr || !addr.includes('@')) {
      setAliasError('Geçerli bir e-posta adresi girin (ör. destek@pinsetmantar.com).')
      return
    }
    if (aliasDraft.forward_enabled && (!aliasDraft.forward_to.trim() || !aliasDraft.forward_to.includes('@'))) {
      setAliasError('Yönlendirme açıkken geçerli bir hedef e-posta adresi girin.')
      return
    }
    setSavingAlias(true)
    try {
      await upsertMailAlias({
        address: addr,
        display_name: aliasDraft.display_name.trim(),
        role_label: aliasDraft.role_label.trim(),
        forward_to: aliasDraft.forward_to.trim(),
        forward_enabled: Boolean(aliasDraft.forward_enabled),
        can_send: Boolean(aliasDraft.can_send),
        is_active: Boolean(aliasDraft.is_active)
      })
      setAliasDialogOpen(false)
      await onRefresh?.()
      onNotify?.(`${addr} adresi kaydedildi.`, 'success')
    } catch (err) {
      setAliasError(err?.message || 'Adres kaydedilemedi.')
    } finally {
      setSavingAlias(false)
    }
  }

  const handleDeleteAlias = (alias) => {
    const addr = alias.address
    if (addr.toLowerCase() === PRIMARY_ALIAS_ADDRESS) return
    onConfirm?.({
      title: 'E-Posta Adresini Sil',
      message: `${addr} adresi ve yönlendirme kuralı kalıcı olarak silinsin mi?`,
      confirmLabel: 'Sil',
      danger: true,
      onConfirm: async () => {
        await deleteMailAlias(addr)
        await onRefresh?.()
        onNotify?.(`${addr} silindi.`, 'info')
      }
    })
  }

  const pickDefaultSender = (preferredAddress = '') => {
    const pref = String(preferredAddress || '').trim().toLowerCase()
    if (pref && sendableAliases.some((a) => a.address.toLowerCase() === pref)) {
      return sendableAliases.find((a) => a.address.toLowerCase() === pref).address
    }
    const info = sendableAliases.find((a) => a.address.toLowerCase() === PRIMARY_ALIAS_ADDRESS)
    return info?.address || sendableAliases[0]?.address || PRIMARY_ALIAS_ADDRESS
  }

  const handleOpenCompose = () => {
    setComposeError('')
    setComposeFrom(pickDefaultSender(''))
    setComposeTo('')
    setComposeSubject('')
    setComposeText('')
    setComposeInReplyTo('')
    setComposeUseTemplate(true)
    setComposeOpen(true)
  }

  const handleOpenReply = (msg) => {
    if (!msg) return
    setComposeError('')
    const isInbound = msg.direction === 'inbound'
    const targetAddr = isInbound
      ? extractEmailAddress(msg.reply_to || msg.from_email)
      : extractEmailAddress(Array.isArray(msg.to_emails) ? msg.to_emails[0] : msg.to_emails)
    const rawSubject = String(msg.subject || '').trim()
    const replySubject = /^re:/i.test(rawSubject) ? rawSubject : `Re: ${rawSubject || 'Pinset'}`
    setComposeFrom(pickDefaultSender(msg.mailbox_address || (isInbound ? '' : extractEmailAddress(msg.from_email))))
    setComposeTo(targetAddr)
    setComposeSubject(replySubject)
    setComposeText(buildQuotedReplyText(msg))
    setComposeInReplyTo(msg.resend_email_id || msg.in_reply_to || String(msg.id || ''))
    setComposeUseTemplate(true)
    setComposeOpen(true)
  }

  const handleSendMail = async (e) => {
    e.preventDefault()
    setComposeError('')
    const to = composeTo.trim()
    const subject = composeSubject.trim()
    const text = composeText.trim()
    if (!composeFrom) {
      setComposeError('Gönderici adres seçin.')
      return
    }
    if (!to || !to.includes('@')) {
      setComposeError('Geçerli bir alıcı e-posta adresi girin.')
      return
    }
    if (!subject) {
      setComposeError('Konu alanı boş bırakılamaz.')
      return
    }
    if (!text) {
      setComposeError('Mesaj içeriği boş bırakılamaz.')
      return
    }
    setSending(true)
    try {
      const payload = {
        from_address: composeFrom,
        to,
        subject,
        text,
        use_brand_template: Boolean(composeUseTemplate)
      }
      if (composeInReplyTo) payload.in_reply_to = composeInReplyTo
      await sendMail(payload)
      setComposeOpen(false)
      await onRefresh?.()
      onNotify?.(`E-posta ${to} adresine gönderildi.`, 'success')
    } catch (err) {
      setComposeError(err?.message || 'E-posta gönderilemedi.')
    } finally {
      setSending(false)
    }
  }

  return (
    <Stack spacing={2.5}>
      {/* Header & Status Row */}
      <Paper variant="outlined" sx={{ p: 2 }}>
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          spacing={2}
          sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', md: 'center' } }}
        >
          <Box>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
              <MailOutlinedIcon color="primary" fontSize="small" />
              <Typography variant="h6">Kurumsal E-Posta Yönetimi</Typography>
              <Chip
                size="small"
                icon={configured.resend_api_key ? <CheckCircleOutlinedIcon /> : <ErrorOutlinedIcon />}
                label={`Resend API: ${configured.resend_api_key ? 'Aktif' : 'Eksik'}`}
                color={configured.resend_api_key ? 'success' : 'error'}
                variant={configured.resend_api_key ? 'outlined' : 'filled'}
              />
              <Chip
                size="small"
                icon={configured.webhook_secret ? <CheckCircleOutlinedIcon /> : <WarningAmberIcon />}
                label={`Webhook: ${configured.webhook_secret ? 'Aktif' : 'Eksik'}`}
                color={configured.webhook_secret ? 'success' : 'warning'}
                variant={configured.webhook_secret ? 'outlined' : 'filled'}
              />
            </Stack>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              @pinsetmantar.com gelen kutusu, yönlendirme kuralları ve kurumsal şablonlu yanıtlar
              {configured.default_forward_to ? ` · Varsayılan yönlendirme: ${configured.default_forward_to}` : ''}
            </Typography>
          </Box>

          <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', gap: 1 }}>
            <Button
              size="small"
              variant="outlined"
              disabled={!isOwner || syncing}
              startIcon={syncing ? <CircularProgress size={16} color="inherit" /> : <SyncIcon />}
              onClick={handleSyncInbound}
            >
              Resend Senkronize Et
            </Button>
            <Button
              size="small"
              variant="contained"
              disabled={!isOwner}
              startIcon={<SendOutlinedIcon />}
              onClick={handleOpenCompose}
            >
              Yeni E-Posta Gönder
            </Button>
            <Tooltip title="E-posta verilerini yenile">
              <span>
                <IconButton
                  size="small"
                  onClick={() => onRefresh?.()}
                  disabled={loading}
                  aria-label="Yenile"
                >
                  <RefreshIcon fontSize="small" />
                </IconButton>
              </span>
            </Tooltip>
          </Stack>
        </Stack>

        <Divider sx={{ my: 1.75 }} />

        <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', gap: 1 }}>
          <Chip
            icon={<InboxOutlinedIcon fontSize="small" />}
            label={`Gelen: ${Number(stats.inbound || 0)}`}
            variant="outlined"
            color="info"
          />
          <Chip
            icon={<ForwardToInboxOutlinedIcon fontSize="small" />}
            label={`Yönlendirilen: ${Number(stats.forwarded || 0)}`}
            variant="outlined"
            color="success"
          />
          <Chip
            icon={<SendOutlinedIcon fontSize="small" />}
            label={`Gönderilen: ${Number(stats.outbound || 0)}`}
            variant="outlined"
            color="primary"
          />
          <Chip
            icon={<MarkEmailReadOutlinedIcon fontSize="small" />}
            label={`Aktif Adres: ${Number(stats.active_aliases ?? aliases.filter((a) => a.is_active !== false).length)}`}
            variant="outlined"
          />
        </Stack>
      </Paper>

      {error && (
        <Alert
          severity="error"
          variant="outlined"
          action={
            <Button color="inherit" size="small" onClick={() => onRefresh?.()}>
              Tekrar Dene
            </Button>
          }
        >
          E-posta verileri yüklenemedi: {error}
        </Alert>
      )}

      {!isOwner && (
        <Alert severity="warning" variant="outlined">
          E-posta gönderimi ve yönlendirme değişiklikleri yalnızca yetkili hesap sahibi için açıktır.
        </Alert>
      )}

      {/* Ready @pinsetmantar.com Mailboxes & Forwarding */}
      <Box>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={1}
          sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'center' }, mb: 1.5 }}
        >
          <Box>
            <Typography variant="h6">Kurumsal Adresler &amp; Yönlendirme</Typography>
            <Typography variant="body2" color="text.secondary">
              Hazır @pinsetmantar.com hesapları ve özel takma adlar
            </Typography>
          </Box>
          <Button
            size="small"
            variant="outlined"
            startIcon={<AddIcon />}
            disabled={!isOwner}
            onClick={handleOpenNewAlias}
          >
            Yeni Adres Ekle
          </Button>
        </Stack>

        {loading && !aliases.length ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
            <CircularProgress size={28} />
          </Box>
        ) : aliases.length === 0 ? (
          <Paper variant="outlined" sx={{ p: 3, textAlign: 'center' }}>
            <Typography variant="body2" color="text.secondary">
              Henüz kayıtlı e-posta adresi bulunamadı.
            </Typography>
          </Paper>
        ) : (
          <Grid container spacing={2}>
            {aliases.map((alias) => {
              const isPrimary = String(alias.address || '').toLowerCase() === PRIMARY_ALIAS_ADDRESS
              const isToggling = togglingAlias === alias.address
              const isTesting = testingAlias === alias.address
              const active = alias.is_active !== false
              return (
                <Grid key={alias.address} size={{ xs: 12, sm: 6, lg: 3 }}>
                  <Paper
                    variant="outlined"
                    sx={{
                      p: 2,
                      height: '100%',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      gap: 1.5,
                      opacity: active ? 1 : 0.68,
                      borderColor: isPrimary ? 'primary.main' : 'divider'
                    }}
                  >
                    <Stack spacing={1}>
                      <Stack direction="row" spacing={1} sx={{ justifyContent: 'space-between', alignItems: 'flex-start', gap: 1 }}>
                        <Box sx={{ minWidth: 0 }}>
                          <Typography variant="subtitle2" noWrap sx={{ fontWeight: 700 }}>
                            {alias.display_name || alias.address}
                          </Typography>
                          <Stack direction="row" spacing={0.5} sx={{ flexWrap: 'wrap', gap: 0.5, mt: 0.5 }}>
                            {alias.role_label && (
                              <Chip size="small" label={alias.role_label} variant="outlined" />
                            )}
                            {!active && (
                              <Chip size="small" label="Pasif" color="default" />
                            )}
                            {alias.can_send !== false && active && (
                              <Chip size="small" label="Gönderim Açık" color="primary" variant="outlined" />
                            )}
                          </Stack>
                        </Box>
                      </Stack>

                      <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', minWidth: 0 }}>
                        <Typography
                          variant="body2"
                          noWrap
                          sx={{
                            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                            fontWeight: 600,
                            flex: 1,
                            minWidth: 0
                          }}
                        >
                          {alias.address}
                        </Typography>
                        <Tooltip title="Adresi kopyala">
                          <IconButton
                            size="small"
                            aria-label={`${alias.address} adresini kopyala`}
                            onClick={() => handleCopyAddress(alias.address)}
                          >
                            <ContentCopyOutlinedIcon fontSize="inherit" />
                          </IconButton>
                        </Tooltip>
                      </Stack>

                      <Divider />

                      <FormControlLabel
                        sx={{ m: 0, alignItems: 'flex-start' }}
                        control={
                          <Switch
                            size="small"
                            checked={Boolean(alias.forward_enabled)}
                            disabled={!isOwner || isToggling}
                            onChange={(_, checked) => handleToggleForward(alias, checked)}
                            sx={{ mr: 0.5, mt: -0.25 }}
                          />
                        }
                        label={
                          <Typography variant="caption" color="text.secondary" sx={{ wordBreak: 'break-word', lineHeight: 1.35 }}>
                            Yönlendirme -&gt; {alias.forward_to || 'Tanımlanmamış'}
                          </Typography>
                        }
                      />
                    </Stack>

                    <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', justifyContent: 'space-between', pt: 0.5 }}>
                      <Stack direction="row" spacing={0.75}>
                        <Button
                          size="small"
                          variant="outlined"
                          startIcon={<EditOutlinedIcon fontSize="small" />}
                          disabled={!isOwner}
                          onClick={() => handleOpenEditAlias(alias)}
                        >
                          Düzenle
                        </Button>
                        <Button
                          size="small"
                          variant="text"
                          disabled={!isOwner || isTesting || !alias.forward_to}
                          startIcon={isTesting ? <CircularProgress size={14} color="inherit" /> : <ForwardToInboxOutlinedIcon fontSize="small" />}
                          onClick={() => handleTestForward(alias)}
                        >
                          Test Gönder
                        </Button>
                      </Stack>

                      <Tooltip title={isPrimary ? 'Ana adres silinemez' : 'Adresi sil'}>
                        <span>
                          <IconButton
                            size="small"
                            color="error"
                            disabled={!isOwner || isPrimary}
                            aria-label={`${alias.address} adresini sil`}
                            onClick={() => handleDeleteAlias(alias)}
                          >
                            <DeleteOutlinedIcon fontSize="small" />
                          </IconButton>
                        </span>
                      </Tooltip>
                    </Stack>
                  </Paper>
                </Grid>
              )
            })}
          </Grid>
        )}
      </Box>

      {/* Inbox & Sent 2-Column Split View */}
      <Paper variant="outlined" sx={{ p: 2 }}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={1.5}
          sx={{ justifyContent: 'space-between', alignItems: { xs: 'stretch', sm: 'center' }, mb: 2 }}
        >
          <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', gap: 1, alignItems: 'center' }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700, mr: 0.5 }}>
              Gelen &amp; Gönderilen Kutusu
            </Typography>
            {[
              { value: 'all', label: 'Tümü' },
              { value: 'inbound', label: 'Gelen' },
              { value: 'outbound', label: 'Gönderilen' }
            ].map((item) => (
              <Chip
                key={item.value}
                size="small"
                clickable
                label={item.label}
                color={directionFilter === item.value ? 'primary' : 'default'}
                variant={directionFilter === item.value ? 'filled' : 'outlined'}
                onClick={() => setDirectionFilter(item.value)}
              />
            ))}
          </Stack>

          <FormControl size="small" sx={{ minWidth: 220 }}>
            <InputLabel id="mail-mailbox-filter-label">Posta Kutusu</InputLabel>
            <Select
              labelId="mail-mailbox-filter-label"
              label="Posta Kutusu"
              value={mailboxFilter}
              onChange={(e) => setMailboxFilter(e.target.value)}
            >
              <MenuItem value="all">Tüm Adresler</MenuItem>
              {mailboxOptions.map((addr) => (
                <MenuItem key={addr} value={addr}>{addr}</MenuItem>
              ))}
            </Select>
          </FormControl>
        </Stack>

        <Grid container spacing={2}>
          {/* Message List */}
          <Grid size={{ xs: 12, md: 5 }}>
            <Paper variant="outlined" sx={{ overflow: 'hidden' }}>
              {loading && !messages.length ? (
                <Box sx={{ display: 'flex', justifyContent: 'center', py: 5 }}>
                  <CircularProgress size={26} />
                </Box>
              ) : filteredMessages.length === 0 ? (
                <Box sx={{ p: 3, textAlign: 'center' }}>
                  <Typography variant="body2" color="text.secondary">
                    Bu filtreye uygun e-posta kaydı yok.
                  </Typography>
                </Box>
              ) : (
                <List disablePadding sx={{ maxHeight: 560, overflowY: 'auto' }}>
                  {filteredMessages.map((msg) => {
                    const isInbound = msg.direction === 'inbound'
                    const st = getStatusMeta(msg.status)
                    const peer = isInbound ? msg.from_email : formatToList(msg.to_emails)
                    return (
                      <ListItemButton
                        key={msg.id}
                        divider
                        selected={selectedId === msg.id}
                        onClick={() => setSelectedId(msg.id)}
                        sx={{ alignItems: 'flex-start', py: 1.5 }}
                      >
                        <ListItemText
                          primary={
                            <Stack direction="row" spacing={1} sx={{ justifyContent: 'space-between', alignItems: 'flex-start', gap: 1 }}>
                              <Typography variant="subtitle2" noWrap sx={{ fontWeight: 700, flex: 1, minWidth: 0 }}>
                                {msg.subject || '(Konusuz)'}
                              </Typography>
                              <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: 'nowrap' }}>
                                {formatTrtDateTime(msg.created_at || msg.last_event_at)}
                              </Typography>
                            </Stack>
                          }
                          secondary={
                            <Stack spacing={0.75} sx={{ mt: 0.5 }}>
                              <Typography variant="caption" color="text.secondary" noWrap>
                                {isInbound ? `Kimden: ${peer}` : `Kime: ${peer}`}
                                {msg.mailbox_address ? ` · ${msg.mailbox_address}` : ''}
                              </Typography>
                              <Stack direction="row" spacing={0.5} sx={{ flexWrap: 'wrap', gap: 0.5 }}>
                                <Chip
                                  size="small"
                                  variant="outlined"
                                  color={isInbound ? 'info' : 'primary'}
                                  icon={isInbound ? <InboxOutlinedIcon sx={{ fontSize: 14 }} /> : <SendOutlinedIcon sx={{ fontSize: 14 }} />}
                                  label={isInbound ? 'Gelen' : 'Gönderilen'}
                                  sx={{ height: 22, fontSize: '0.7rem' }}
                                />
                                <Chip
                                  size="small"
                                  color={st.color}
                                  label={st.label}
                                  sx={{ height: 22, fontSize: '0.7rem' }}
                                />
                              </Stack>
                            </Stack>
                          }
                          slotProps={{ secondary: { component: 'div' } }}
                        />
                      </ListItemButton>
                    )
                  })}
                </List>
              )}
            </Paper>
          </Grid>

          {/* Message Detail Pane */}
          <Grid size={{ xs: 12, md: 7 }}>
            <Paper variant="outlined" sx={{ p: 2, minHeight: 320 }}>
              {!detailMessage ? (
                <Stack spacing={1} sx={{ alignItems: 'center', justifyContent: 'center', py: 8, textAlign: 'center' }}>
                  <MailOutlinedIcon color="disabled" fontSize="large" />
                  <Typography variant="body2" color="text.secondary">
                    Detaylarını görmek için sol listeden bir ileti seçin.
                  </Typography>
                </Stack>
              ) : (
                <Stack spacing={2}>
                  <Stack
                    direction={{ xs: 'column', sm: 'row' }}
                    spacing={1.5}
                    sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'flex-start' } }}
                  >
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                      <Typography variant="h6" sx={{ wordBreak: 'break-word' }}>
                        {detailMessage.subject || '(Konusuz)'}
                      </Typography>
                      <Stack direction="row" spacing={0.75} sx={{ flexWrap: 'wrap', gap: 0.75, mt: 1 }}>
                        <Chip
                          size="small"
                          variant="outlined"
                          color={detailMessage.direction === 'inbound' ? 'info' : 'primary'}
                          label={detailMessage.direction === 'inbound' ? 'Gelen' : 'Gönderilen'}
                        />
                        <Chip
                          size="small"
                          color={getStatusMeta(detailMessage.status).color}
                          label={getStatusMeta(detailMessage.status).label}
                        />
                        {detailMessage.mailbox_address && (
                          <Chip size="small" variant="outlined" label={`Kutu: ${detailMessage.mailbox_address}`} />
                        )}
                      </Stack>
                    </Box>

                    <Button
                      variant="contained"
                      size="small"
                      disabled={!isOwner}
                      startIcon={<ReplyIcon />}
                      onClick={() => handleOpenReply(detailMessage)}
                    >
                      Yanıtla
                    </Button>
                  </Stack>

                  <Box
                    sx={{
                      p: 1.5,
                      borderRadius: 1.5,
                      bgcolor: 'action.hover',
                      display: 'grid',
                      gap: 0.5
                    }}
                  >
                    <Typography variant="caption" color="text.secondary">
                      <strong>Kimden:</strong> {detailMessage.from_email || '—'}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      <strong>Kime:</strong> {formatToList(detailMessage.to_emails) || '—'}
                    </Typography>
                    {detailMessage.reply_to && (
                      <Typography variant="caption" color="text.secondary">
                        <strong>Yanıt Adresi:</strong> {detailMessage.reply_to}
                      </Typography>
                    )}
                    {detailMessage.forwarded_to && (
                      <Typography variant="caption" color="text.secondary">
                        <strong>Yönlendirilen:</strong> {detailMessage.forwarded_to}
                      </Typography>
                    )}
                    <Typography variant="caption" color="text.secondary">
                      <strong>Tarih:</strong> {formatTrtDateTime(detailMessage.created_at) || '—'}
                      {detailMessage.last_event_at ? ` · Son olay: ${formatTrtDateTime(detailMessage.last_event_at)}` : ''}
                    </Typography>
                    {detailMessage.resend_email_id && (
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        sx={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace' }}
                      >
                        <strong>Resend ID:</strong> {detailMessage.resend_email_id}
                      </Typography>
                    )}
                  </Box>

                  <Divider />

                  {detailQuery.isFetching && !hasBodyText && !hasBodyHtml ? (
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 4, justifyContent: 'center' }}>
                      <CircularProgress size={22} />
                      <Typography variant="body2" color="text.secondary">
                        İleti gövdesi yükleniyor...
                      </Typography>
                    </Box>
                  ) : detailQuery.error ? (
                    <Alert
                      severity="error"
                      variant="outlined"
                      action={
                        <Button color="inherit" size="small" onClick={() => detailQuery.refetch()}>
                          Tekrar Dene
                        </Button>
                      }
                    >
                      İleti içeriği alınamadı: {detailQuery.error.message}
                    </Alert>
                  ) : (
                    <Stack spacing={1.5}>
                      {(hasBodyText || hasBodyHtml) && (
                        <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
                          <Typography variant="caption" color="text.secondary">
                            İçerik Görünümü
                          </Typography>
                          <ToggleButtonGroup
                            size="small"
                            exclusive
                            value={bodyMode}
                            onChange={(_, next) => {
                              if (next) setBodyMode(next)
                            }}
                          >
                            <ToggleButton value="text" disabled={!hasBodyText}>
                              <TextSnippetOutlinedIcon fontSize="small" sx={{ mr: 0.5 }} />
                              Düz Metin
                            </ToggleButton>
                            <ToggleButton value="html" disabled={!hasBodyHtml}>
                              <CodeOutlinedIcon fontSize="small" sx={{ mr: 0.5 }} />
                              HTML (Güvenli)
                            </ToggleButton>
                          </ToggleButtonGroup>
                        </Stack>
                      )}

                      {bodyMode === 'html' && hasBodyHtml ? (
                        <Box
                          component="iframe"
                          sandbox=""
                          referrerPolicy="no-referrer"
                          title="E-posta HTML içeriği"
                          srcDoc={detailMessage.body_html}
                          sx={{
                            width: '100%',
                            minHeight: 340,
                            border: 1,
                            borderColor: 'divider',
                            borderRadius: 1.5,
                            bgcolor: '#ffffff',
                            colorScheme: 'light'
                          }}
                        />
                      ) : hasBodyText ? (
                        <Box
                          component="pre"
                          sx={{
                            m: 0,
                            p: 2,
                            borderRadius: 1.5,
                            bgcolor: 'action.hover',
                            whiteSpace: 'pre-wrap',
                            wordBreak: 'break-word',
                            fontFamily: 'inherit',
                            fontSize: '0.88rem',
                            lineHeight: 1.6,
                            maxHeight: 460,
                            overflowY: 'auto'
                          }}
                        >
                          {detailMessage.body_text}
                        </Box>
                      ) : (
                        <Alert severity="info" variant="outlined">
                          Bu ileti için saklanmış gövde metni bulunmuyor.
                        </Alert>
                      )}
                    </Stack>
                  )}
                </Stack>
              )}
            </Paper>
          </Grid>
        </Grid>
      </Paper>

      {/* Alias Create / Edit Dialog */}
      <Dialog
        open={aliasDialogOpen}
        onClose={() => !savingAlias && setAliasDialogOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <Box component="form" onSubmit={handleSaveAlias}>
          <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', pr: 1.5 }}>
            {aliasDraft.isNew ? 'Yeni E-Posta Adresi Ekle' : `Adresi Düzenle: ${aliasDraft.address}`}
            <IconButton
              size="small"
              aria-label="Kapat"
              disabled={savingAlias}
              onClick={() => setAliasDialogOpen(false)}
            >
              <CloseIcon fontSize="small" />
            </IconButton>
          </DialogTitle>
          <DialogContent dividers>
            <Stack spacing={2}>
              {aliasError && <Alert severity="error">{aliasError}</Alert>}
              <TextField
                label="E-Posta Adresi"
                placeholder="destek@pinsetmantar.com"
                size="small"
                required
                fullWidth
                type="email"
                disabled={!aliasDraft.isNew || savingAlias}
                value={aliasDraft.address}
                onChange={(e) => setAliasDraft((d) => ({ ...d, address: e.target.value }))}
              />
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                <TextField
                  label="Görünen Ad"
                  placeholder="Pinset Destek"
                  size="small"
                  fullWidth
                  disabled={savingAlias}
                  value={aliasDraft.display_name}
                  onChange={(e) => setAliasDraft((d) => ({ ...d, display_name: e.target.value }))}
                />
                <TextField
                  label="Rol / Etiket"
                  placeholder="Müşteri İlişkileri"
                  size="small"
                  fullWidth
                  disabled={savingAlias}
                  value={aliasDraft.role_label}
                  onChange={(e) => setAliasDraft((d) => ({ ...d, role_label: e.target.value }))}
                />
              </Stack>
              <TextField
                label="Yönlendirilecek Adres"
                placeholder="ornek@gmail.com"
                size="small"
                fullWidth
                type="email"
                disabled={savingAlias}
                value={aliasDraft.forward_to}
                onChange={(e) => setAliasDraft((d) => ({ ...d, forward_to: e.target.value }))}
              />
              <Stack spacing={0.5}>
                <FormControlLabel
                  control={
                    <Switch
                      checked={Boolean(aliasDraft.forward_enabled)}
                      disabled={savingAlias}
                      onChange={(_, checked) => setAliasDraft((d) => ({ ...d, forward_enabled: checked }))}
                    />
                  }
                  label="Gelen e-postaları bu adrese yönlendir"
                />
                <FormControlLabel
                  control={
                    <Switch
                      checked={Boolean(aliasDraft.can_send)}
                      disabled={savingAlias}
                      onChange={(_, checked) => setAliasDraft((d) => ({ ...d, can_send: checked }))}
                    />
                  }
                  label="Bu adresten e-posta gönderilebilsin"
                />
                <FormControlLabel
                  control={
                    <Switch
                      checked={Boolean(aliasDraft.is_active)}
                      disabled={savingAlias}
                      onChange={(_, checked) => setAliasDraft((d) => ({ ...d, is_active: checked }))}
                    />
                  }
                  label="Adres aktif"
                />
              </Stack>
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button disabled={savingAlias} onClick={() => setAliasDialogOpen(false)}>
              Vazgeç
            </Button>
            <Button
              type="submit"
              variant="contained"
              disabled={savingAlias}
              startIcon={savingAlias ? <CircularProgress size={16} color="inherit" /> : undefined}
            >
              Kaydet
            </Button>
          </DialogActions>
        </Box>
      </Dialog>

      {/* Compose / Reply Dialog */}
      <Dialog
        open={composeOpen}
        onClose={() => !sending && setComposeOpen(false)}
        maxWidth="md"
        fullWidth
      >
        <Box component="form" onSubmit={handleSendMail}>
          <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', pr: 1.5 }}>
            {composeInReplyTo ? 'E-Postayı Yanıtla' : 'Yeni E-Posta Gönder'}
            <IconButton
              size="small"
              aria-label="Kapat"
              disabled={sending}
              onClick={() => setComposeOpen(false)}
            >
              <CloseIcon fontSize="small" />
            </IconButton>
          </DialogTitle>
          <DialogContent dividers>
            <Stack spacing={2}>
              {composeError && <Alert severity="error">{composeError}</Alert>}
              {composeInReplyTo && (
                <Chip
                  size="small"
                  variant="outlined"
                  icon={<ReplyIcon fontSize="small" />}
                  label={`Yanıtlanan ileti ID: ${composeInReplyTo}`}
                  sx={{ alignSelf: 'flex-start' }}
                />
              )}
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                <FormControl size="small" required sx={{ minWidth: { xs: '100%', sm: 260 } }}>
                  <InputLabel id="mail-compose-from-label">Gönderen</InputLabel>
                  <Select
                    labelId="mail-compose-from-label"
                    label="Gönderen"
                    value={composeFrom}
                    disabled={sending}
                    onChange={(e) => setComposeFrom(e.target.value)}
                  >
                    {sendableAliases.map((alias) => (
                      <MenuItem key={alias.address} value={alias.address}>
                        {alias.display_name ? `${alias.display_name} <${alias.address}>` : alias.address}
                      </MenuItem>
                    ))}
                    {composeFrom && !sendableAliases.some((a) => a.address === composeFrom) && (
                      <MenuItem value={composeFrom}>{composeFrom}</MenuItem>
                    )}
                  </Select>
                </FormControl>

                <TextField
                  label="Kime"
                  type="email"
                  size="small"
                  required
                  fullWidth
                  disabled={sending}
                  value={composeTo}
                  onChange={(e) => setComposeTo(e.target.value)}
                />
              </Stack>

              <TextField
                label="Konu"
                size="small"
                required
                fullWidth
                disabled={sending}
                value={composeSubject}
                onChange={(e) => setComposeSubject(e.target.value)}
              />

              <TextField
                label="Mesaj"
                multiline
                minRows={7}
                required
                fullWidth
                disabled={sending}
                value={composeText}
                onChange={(e) => setComposeText(e.target.value)}
              />

              <FormControlLabel
                control={
                  <Checkbox
                    checked={composeUseTemplate}
                    disabled={sending}
                    onChange={(_, checked) => setComposeUseTemplate(checked)}
                  />
                }
                label="Pinset v3 kurumsal şablonuyla sar"
              />
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button disabled={sending} onClick={() => setComposeOpen(false)}>
              Vazgeç
            </Button>
            <Button
              type="submit"
              variant="contained"
              disabled={sending}
              startIcon={sending ? <CircularProgress size={16} color="inherit" /> : <SendOutlinedIcon />}
            >
              {sending ? 'Gönderiliyor...' : 'Gönder'}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>
    </Stack>
  )
}

import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Divider,
  Drawer,
  FormControl,
  FormControlLabel,
  IconButton,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  Switch,
  TextField,
  Typography
} from '@mui/material'
import CloseIcon from '@mui/icons-material/Close'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import CloudUploadOutlinedIcon from '@mui/icons-material/CloudUploadOutlined'
import SaveOutlinedIcon from '@mui/icons-material/SaveOutlined'
import SendRoundedIcon from '@mui/icons-material/SendRounded'
import ContentCopyIcon from '@mui/icons-material/ContentCopy'
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined'
import ScheduleIcon from '@mui/icons-material/Schedule'
import SyncAltIcon from '@mui/icons-material/SyncAlt'
import ReplayIcon from '@mui/icons-material/Replay'
import VerifiedUserOutlinedIcon from '@mui/icons-material/VerifiedUserOutlined'
import WarningAmberIcon from '@mui/icons-material/WarningAmber'
import ShieldOutlinedIcon from '@mui/icons-material/ShieldOutlined'
import {
  ALLOWED_MEDIA_TYPES,
  CAPTION_LIMITS,
  MAX_IMAGE_BYTES,
  MAX_VIDEO_BYTES,
  PILLAR_OPTIONS,
  PLATFORM_SHORT_LABELS,
  POST_PLATFORM_LABELS,
  POST_PLATFORMS,
  STATUS_LABELS,
  copyToClipboard,
  detectMediaType,
  formatTrtDateTime,
  getFailedTargets,
  getPlatformPublishInfo,
  isSafeHttps,
  isoToLocalInput,
  localInputToIso
} from '../constants'
import { callSocial } from '../api'

function parseTagsInput(raw) {
  const seen = new Set()
  const out = []
  for (const part of String(raw || '').split(',')) {
    const clean = part.trim()
    if (!clean) continue
    const key = clean.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(clean.slice(0, 40))
    if (out.length >= 15) break
  }
  return out
}

function createInitialState(post) {
  const defaults = post || {
    platform: 'instagram_reels',
    target_platforms: ['instagram_reels', 'tiktok', 'youtube_shorts'],
    pillar: 'Gerçek Tesis',
    status: 'taslak',
    title: '',
    caption: '',
    hashtags: '',
    hook: '',
    visual_brief: '',
    script: '',
    scheduled_date: '',
    week: '',
    day: '',
    campaign_slug: '',
    slug: '',
    live_url: '',
    media_url: '',
    media_type: '',
    cover_url: '',
    featured_on_site: false,
    platform_overrides: {}
  }
  const ov = defaults.platform_overrides || {}
  const targets =
    Array.isArray(defaults.target_platforms) && defaults.target_platforms.length
      ? [...new Set(defaults.target_platforms.filter((p) => POST_PLATFORMS.includes(p)))]
      : [POST_PLATFORMS.includes(defaults.platform) ? defaults.platform : 'instagram_reels']
  const customCaps = ov.captions && typeof ov.captions === 'object' ? { ...ov.captions } : {}
  const hasCustom = Object.values(customCaps).some((v) => typeof v === 'string' && v.trim().length > 0)
  const ytTags = Array.isArray(ov.youtube_tags)
    ? ov.youtube_tags.join(', ')
    : typeof ov.youtube_tags === 'string'
      ? ov.youtube_tags
      : ''
  const hasRealHuman = Boolean(ov.has_real_human)
  const contentFormat = ['real_human_camera', 'hybrid_gameplay', 'animation_story'].includes(ov.content_format)
    ? ov.content_format
    : hasRealHuman
      ? 'real_human_camera'
      : 'animation_story'

  return {
    title: defaults.title || '',
    platform: targets.includes(defaults.platform) ? defaults.platform : targets[0],
    target_platforms: targets,
    pillar: defaults.pillar || 'Gerçek Tesis',
    status: defaults.status || 'taslak',
    caption: defaults.caption || '',
    hashtags: Array.isArray(defaults.hashtags) ? defaults.hashtags.join(' ') : defaults.hashtags || '',
    hook: defaults.hook || '',
    visual_brief: defaults.visual_brief || '',
    script: defaults.script || '',
    scheduled_date: defaults.scheduled_date || '',
    scheduled_at_input: isoToLocalInput(ov.scheduled_at),
    week: defaults.week ?? '',
    day: defaults.day ?? '',
    campaign_slug: defaults.campaign_slug || '',
    slug: defaults.slug || '',
    live_url: defaults.live_url || '',
    media_url: defaults.media_url || '',
    media_type: defaults.media_type || '',
    cover_url: defaults.cover_url || '',
    featured_on_site: Boolean(defaults.featured_on_site),
    has_real_human: hasRealHuman,
    content_format: contentFormat,
    ai_disclosure: Boolean(ov.ai_disclosure),
    youtube_title: ov.youtube_title || '',
    youtube_privacy: ov.youtube_privacy || 'public',
    youtube_tags: ytTags,
    tiktok_mode: ov.tiktok_mode || 'inbox',
    instagram_share_to_feed: ov.instagram_share_to_feed !== false,
    useCustomCaptions: hasCustom,
    customCaptions: customCaps,
    syncYouTubeLive: false
  }
}

export default function ComposerDrawer({
  open,
  post,
  isOwner,
  r2UploadReady,
  postizConnected,
  publishStage = '',
  onClose,
  onSaved,
  onRequestPublish,
  onRetryFailed,
  retryingKey = '',
  onNotify
}) {
  const [form, setForm] = useState(() => createInitialState(post))
  const [saving, setSaving] = useState(false)
  const [savingCaption, setSavingCaption] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [uploadStatus, setUploadStatus] = useState('')
  const [dragOver, setDragOver] = useState(false)
  const [scheduleAt, setScheduleAt] = useState('')
  const [syncNotes, setSyncNotes] = useState([])
  const fileRef = useRef(null)

  const postId = post?.id || null
  const draftSeed = postId
    ? ''
    : `${post?.slug || ''}|${post?.media_url || ''}|${post?.title || ''}|${post?.platform_overrides?.content_format || ''}|${post?.platform_overrides?.has_real_human ? '1' : '0'}`
  useEffect(() => {
    if (open) {
      setForm(createInitialState(post))
      setUploadStatus('')
      setScheduleAt('')
      setSyncNotes([])
    }
    // Reset form only when opening drawer or switching to a different post / draft seed
    // so live 6s auto-polling updates status chips without clobbering unsaved edits.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, postId, draftSeed])

  const combinedCaptionLength = useMemo(() => {
    const parts = [form.caption.trim(), form.hashtags.trim()].filter(Boolean)
    return parts.join('\n\n').length
  }, [form.caption, form.hashtags])

  const mediaKind = useMemo(
    () => detectMediaType(form.media_url, form.media_type),
    [form.media_url, form.media_type]
  )

  const failedTargets = useMemo(() => (post?.id ? getFailedTargets(post) : []), [post])

  const pillarOptions = useMemo(() => {
    const cur = String(form.pillar || '').trim()
    return cur && !PILLAR_OPTIONS.includes(cur) ? [cur, ...PILLAR_OPTIONS] : PILLAR_OPTIONS
  }, [form.pillar])

  const toggleTargetPlatform = (key) => {
    setForm((prev) => {
      const exists = prev.target_platforms.includes(key)
      let next = exists
        ? prev.target_platforms.filter((p) => p !== key)
        : [...prev.target_platforms, key]
      if (!next.length) next = [key]
      const primary = next.includes(prev.platform) ? prev.platform : next[0]
      return { ...prev, target_platforms: next, platform: primary }
    })
  }

  const updateCustomCaption = (platformKey, value) => {
    setForm((prev) => ({
      ...prev,
      customCaptions: { ...prev.customCaptions, [platformKey]: value }
    }))
  }

  const buildPayload = () => {
    const targets = form.target_platforms.length ? form.target_platforms : [form.platform || 'instagram_reels']
    const primary = targets.includes(form.platform) ? form.platform : targets[0]
    const mediaUrl = form.media_url.trim()
    const mediaType = mediaUrl ? form.media_type || detectMediaType(mediaUrl) : ''
    const captionsObj = {}
    if (form.useCustomCaptions) {
      for (const [k, v] of Object.entries(form.customCaptions || {})) {
        if (typeof v === 'string' && v.trim()) captionsObj[k] = v.trim()
      }
    }
    const scheduledAtIso = localInputToIso(form.scheduled_at_input)
    const ytTags = parseTagsInput(form.youtube_tags)
    const scheduledDateVal = form.scheduled_date || (scheduledAtIso ? form.scheduled_at_input.slice(0, 10) : '')
    return {
      action: 'save_post',
      id: post?.id || undefined,
      revision: post?.revision,
      platform: primary,
      target_platforms: targets,
      pillar: form.pillar,
      status: form.status,
      scheduled_date: scheduledDateVal || null,
      week: form.week !== '' ? Number(form.week) : null,
      day: form.day !== '' ? Number(form.day) : null,
      title: form.title.trim(),
      campaign_slug: form.campaign_slug.trim(),
      slug: form.slug.trim() || undefined,
      media_url: mediaUrl,
      media_type: mediaType,
      cover_url: form.cover_url.trim(),
      platform_overrides: {
        youtube_title: form.youtube_title.trim().slice(0, 100),
        youtube_privacy: form.youtube_privacy,
        ...(ytTags.length ? { youtube_tags: ytTags } : {}),
        tiktok_mode: form.tiktok_mode,
        instagram_share_to_feed: Boolean(form.instagram_share_to_feed),
        has_real_human: Boolean(form.has_real_human),
        content_format: form.content_format,
        ai_disclosure: Boolean(form.ai_disclosure),
        ...(scheduledAtIso ? { scheduled_at: scheduledAtIso } : {}),
        ...(Object.keys(captionsObj).length ? { captions: captionsObj } : {})
      },
      hook: form.hook.trim(),
      visual_brief: form.visual_brief.trim(),
      script: form.script.trim(),
      caption: form.caption.trim(),
      hashtags: form.hashtags.trim(),
      live_url: form.live_url.trim(),
      featured_on_site: Boolean(form.featured_on_site)
    }
  }

  const handleUploadFile = async (file) => {
    if (!file) return
    if (!r2UploadReady) {
      onNotify('Doğrudan R2 yükleme aktif değil. Medya URL alanını kullanabilirsiniz.', 'warning')
      return
    }
    const contentType = file.type || ''
    if (!ALLOWED_MEDIA_TYPES.has(contentType)) {
      setUploadStatus('Desteklenmeyen dosya türü. MP4, MOV, JPG, PNG veya WEBP seçin.')
      return
    }
    const isVideo = contentType.startsWith('video/')
    const maxBytes = isVideo ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES
    if (file.size > maxBytes) {
      setUploadStatus(isVideo ? 'Video boyutu 150 MB sınırını aşıyor.' : 'Görsel boyutu 15 MB sınırını aşıyor.')
      return
    }
    setUploading(true)
    setUploadStatus('R2 yükleme bağlantısı hazırlanıyor...')
    try {
      const signed = await callSocial({
        action: 'presign_media',
        filename: file.name,
        content_type: contentType,
        size: file.size
      })
      if (!signed?.upload_url || !signed?.public_url) {
        throw new Error('R2 yükleme bağlantısı oluşturulamadı.')
      }
      setUploadStatus(`R2'ye yükleniyor (${Math.max(0.1, Math.round((file.size / 1024 / 1024) * 10) / 10)} MB)...`)
      const putRes = await fetch(signed.upload_url, {
        method: 'PUT',
        headers: { 'Content-Type': contentType },
        body: file
      })
      if (!putRes.ok) {
        throw new Error(`Yükleme reddedildi (HTTP ${putRes.status}).`)
      }
      setForm((prev) => ({
        ...prev,
        media_url: signed.public_url,
        media_type: isVideo ? 'video' : 'image'
      }))
      setUploadStatus('Yüklendi ve forma eklendi. Kaydetmeyi unutmayın.')
      onNotify('Medya R2’ye yüklendi.', 'success')
    } catch (e) {
      setUploadStatus(e.message || 'Medya yüklenemedi.')
      onNotify(e.message || 'Medya yüklenemedi.', 'error')
    } finally {
      setUploading(false)
    }
  }

  const handleSavePost = async () => {
    if (!form.title.trim()) {
      onNotify('Lütfen önce gönderi başlığını girin.', 'warning')
      return null
    }
    setSaving(true)
    try {
      const saved = await callSocial(buildPayload())
      const savedPost = saved?.id ? saved : saved?.post
      onNotify('Gönderi kaydedildi.', 'success')
      await onSaved(savedPost, true)
      return savedPost
    } catch (e) {
      onNotify(e.message || 'Gönderi kaydedilemedi.', 'error')
      return null
    } finally {
      setSaving(false)
    }
  }

  const handleSaveSharedCaption = async () => {
    if (!post?.id) {
      onNotify('Ortak açıklama güncellemesi için önce gönderiyi kaydedin.', 'warning')
      return
    }
    setSavingCaption(true)
    setSyncNotes([])
    try {
      const platformCaptions = {}
      if (form.useCustomCaptions) {
        for (const key of form.target_platforms) {
          if (form.customCaptions[key]?.trim()) {
            platformCaptions[key] = form.customCaptions[key].trim()
          }
        }
      }
      const res = await callSocial({
        action: 'update_shared_caption',
        id: post.id,
        caption: form.caption.trim(),
        hashtags: form.hashtags.trim(),
        platform_captions: platformCaptions,
        sync_live: Boolean(form.syncYouTubeLive)
      })
      const notes = Array.isArray(res?.sync_notes) ? res.sync_notes : []
      setSyncNotes(notes)
      await onSaved(res?.post || post, false)
      onNotify(
        notes.length
          ? `Ortak açıklama kaydedildi (${notes.length} platform notu).`
          : 'Ortak açıklama tüm seçili platformlara kaydedildi.',
        'success'
      )
    } catch (e) {
      onNotify(e.message || 'Ortak açıklama kaydedilemedi.', 'error')
    } finally {
      setSavingCaption(false)
    }
  }

  const handleSaveAndPublish = async (mode = 'auto', isoSchedule = undefined) => {
    if (!form.title.trim()) {
      onNotify('Lütfen önce gönderi başlığını girin.', 'warning')
      return
    }
    const payload = buildPayload()
    const skippedTargets = payload.target_platforms.filter(
      (k) => getPlatformPublishInfo(post, k).state === 'published'
    )
    const pendingTargets = payload.target_platforms.filter(
      (k) => getPlatformPublishInfo(post, k).state !== 'published'
    )
    if (!pendingTargets.length) {
      onNotify('Seçili tüm platformlarda bu gönderi zaten yayında — tekrar paylaşılmadı.', 'info')
      return
    }
    const processingTargets = payload.target_platforms.filter(
      (k) => getPlatformPublishInfo(post, k).state === 'preparing' || getPlatformPublishInfo(post, k).state === 'uploading'
    )
    onRequestPublish({
      title: form.title.trim(),
      targets: pendingTargets,
      skippedTargets,
      processingTargets,
      mode,
      scheduleAt: isoSchedule,
      savePayload: payload
    })
  }

  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      slotProps={{
        paper: {
          sx: {
            width: { xs: '100vw', sm: '92vw', md: 820 },
            maxWidth: '100vw',
            display: 'flex',
            flexDirection: 'column',
            bgcolor: 'background.default'
          }
        }
      }}
    >
      {/* Header */}
      <Stack
        direction="row"
        sx={{
          px: 2.5,
          py: 1.75,
          borderBottom: 1,
          borderColor: 'divider',
          bgcolor: 'background.paper',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1.5,
          flexShrink: 0
        }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="overline" color="primary" sx={{ fontWeight: 800, lineHeight: 1.2 }}>
            Çoklu Platform Düzenleyici
          </Typography>
          <Typography variant="h6" noWrap>
            {post?.id ? 'Gönderiyi & Ortak Açıklamayı Düzenle' : 'Yeni Gönderi'}
          </Typography>
        </Box>
        <IconButton onClick={onClose} aria-label="Kapat">
          <CloseIcon />
        </IconButton>
      </Stack>

      {/* Body */}
      <Box sx={{ flex: 1, overflowY: 'auto', p: { xs: 2, sm: 2.5 } }}>
        <Stack spacing={2}>
          {/* 1. Target Platforms */}
          <Paper variant="outlined" sx={{ p: 2, borderRadius: 2.5 }}>
            <Typography variant="overline" color="primary" sx={{ fontWeight: 800 }}>
              1. Hedef Platformlar
            </Typography>
            <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: 'wrap', mt: 1 }}>
              {POST_PLATFORMS.map((key) => {
                const selected = form.target_platforms.includes(key)
                const pubInfo = post?.publish_results?.[key] ? getPlatformPublishInfo(post, key) : null
                const pubEntry = pubInfo?.entry
                const isLive = pubInfo?.state === 'published'
                const isUploading = pubInfo?.state === 'uploading'
                const isPreparing = pubInfo?.state === 'preparing'
                const isScheduled = pubInfo?.state === 'scheduled'
                const isDraftBox = pubInfo?.state === 'draft_box'
                const isErr = pubInfo?.state === 'error'
                const chipColor = isLive
                  ? 'success'
                  : isUploading
                    ? 'info'
                    : isPreparing
                      ? 'warning'
                      : isErr
                        ? 'error'
                        : (selected || isScheduled || isDraftBox)
                          ? 'primary'
                          : 'default'
                const chipLabel = isLive
                  ? `${POST_PLATFORM_LABELS[key]} · Yayında`
                  : isUploading
                    ? `${POST_PLATFORM_LABELS[key]} · Yükleniyor`
                    : isPreparing
                      ? `${POST_PLATFORM_LABELS[key]} · Hazırlanıyor`
                      : isScheduled
                        ? `${POST_PLATFORM_LABELS[key]} · Planlandı`
                        : isDraftBox
                          ? `${POST_PLATFORM_LABELS[key]} · Taslak`
                          : isErr
                            ? `${POST_PLATFORM_LABELS[key]} · Hata`
                            : POST_PLATFORM_LABELS[key]
                const activeFill = selected || isLive || isUploading || isPreparing || isScheduled || isDraftBox || isErr
                return (
                  <Chip
                    key={key}
                    label={chipLabel}
                    title={
                      isErr && pubEntry?.error
                        ? String(pubEntry.error)
                        : isUploading
                          ? 'Medya platforma yükleniyor...'
                          : isPreparing
                            ? 'Instagram konteyneri hazırlanıyor (otomatik yenileniyor).'
                            : undefined
                    }
                    clickable
                    color={chipColor}
                    variant={activeFill ? 'filled' : 'outlined'}
                    icon={
                      isUploading || isPreparing ? (
                        <CircularProgress size={12} color="inherit" sx={{ ml: 0.75 }} />
                      ) : (
                        <Checkbox
                          size="small"
                          checked={selected}
                          sx={{
                            p: 0,
                            ml: 0.5,
                            color: activeFill && chipColor !== 'default' ? `${chipColor}.contrastText` : undefined,
                            '&.Mui-checked': {
                              color: chipColor !== 'default' ? `${chipColor}.contrastText` : undefined
                            }
                          }}
                          tabIndex={-1}
                          disableRipple
                        />
                      )
                    }
                    onClick={() => toggleTargetPlatform(key)}
                  />
                )
              })}
            </Stack>

            {failedTargets.length > 0 && (
              <Alert severity="error" variant="outlined" sx={{ mt: 1.5 }}>
                <Stack spacing={1}>
                  <Stack
                    direction="row"
                    spacing={1}
                    sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}
                  >
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>
                      Yayın hatası bulunan platform{failedTargets.length > 1 ? 'lar' : ''}
                    </Typography>
                    {failedTargets.length > 1 && isOwner && onRetryFailed && (
                      <Button
                        size="small"
                        color="error"
                        variant="outlined"
                        startIcon={
                          retryingKey === `${post.id}:${failedTargets.join(',')}` ? (
                            <CircularProgress size={14} color="inherit" />
                          ) : (
                            <ReplayIcon fontSize="small" />
                          )
                        }
                        disabled={Boolean(retryingKey) || saving}
                        onClick={() => onRetryFailed(post, failedTargets)}
                      >
                        Tüm Hatalıları Yeniden Dene
                      </Button>
                    )}
                  </Stack>
                  {failedTargets.map((key) => {
                    const entry = getPlatformPublishInfo(post, key).entry || {}
                    const isRetrying = retryingKey === `${post.id}:${key}` || retryingKey === `${post.id}:${failedTargets.join(',')}`
                    const retryTime = entry.retry_after ? formatTrtDateTime(entry.retry_after) : ''
                    return (
                      <Stack
                        key={key}
                        direction={{ xs: 'column', sm: 'row' }}
                        spacing={1}
                        sx={{
                          alignItems: { xs: 'flex-start', sm: 'center' },
                          justifyContent: 'space-between'
                        }}
                      >
                        <Box sx={{ minWidth: 0 }}>
                          <Typography variant="caption" sx={{ fontWeight: 700, display: 'block' }}>
                            {POST_PLATFORM_LABELS[key] || key}: {String(entry.error || 'Bilinmeyen yayın hatası.')}
                          </Typography>
                          {retryTime && (
                            <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                              Sonraki otomatik deneme: {retryTime}
                            </Typography>
                          )}
                        </Box>
                        {isOwner && onRetryFailed && (
                          <Button
                            size="small"
                            color="error"
                            variant="contained"
                            startIcon={isRetrying ? <CircularProgress size={14} color="inherit" /> : <ReplayIcon fontSize="small" />}
                            disabled={Boolean(retryingKey) || saving}
                            onClick={() => onRetryFailed(post, [key])}
                            sx={{ whiteSpace: 'nowrap', flexShrink: 0 }}
                          >
                            Yeniden Dene
                          </Button>
                        )}
                      </Stack>
                    )
                  })}
                </Stack>
              </Alert>
            )}

            {form.target_platforms.includes('instagram_story') && (
              <Alert severity="info" variant="outlined" sx={{ mt: 1.5 }}>
                IG Hikâye paylaşımında açıklama ve kapak gönderilmez; 9:16 video/görsel doğrudan paylaşılır.
              </Alert>
            )}

            {publishStage && (
              <Alert
                severity="info"
                variant="filled"
                icon={<CircularProgress size={16} color="inherit" />}
                sx={{ mt: 1.25 }}
              >
                {publishStage}
              </Alert>
            )}

            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25} sx={{ mt: 2 }}>
              <FormControl size="small" fullWidth>
                <InputLabel>Ana Platform</InputLabel>
                <Select
                  label="Ana Platform"
                  value={form.platform}
                  onChange={(e) => {
                    const val = e.target.value
                    setForm((prev) => ({
                      ...prev,
                      platform: val,
                      target_platforms: prev.target_platforms.includes(val)
                        ? prev.target_platforms
                        : [...prev.target_platforms, val]
                    }))
                  }}
                >
                  {POST_PLATFORMS.map((k) => (
                    <MenuItem key={k} value={k}>
                      {POST_PLATFORM_LABELS[k]}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
              <FormControl size="small" fullWidth>
                <InputLabel>İçerik Sütunu</InputLabel>
                <Select
                  label="İçerik Sütunu"
                  value={form.pillar}
                  onChange={(e) => setForm((p) => ({ ...p, pillar: e.target.value }))}
                >
                  {pillarOptions.map((pil) => (
                    <MenuItem key={pil} value={pil}>
                      {pil}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
              <FormControl size="small" fullWidth>
                <InputLabel>Durum</InputLabel>
                <Select
                  label="Durum"
                  value={form.status}
                  onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                >
                  {Object.entries(STATUS_LABELS).map(([k, lbl]) => (
                    <MenuItem key={k} value={k}>
                      {lbl}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Stack>

            <TextField
              sx={{ mt: 1.5 }}
              label="Gönderi Başlığı"
              size="small"
              fullWidth
              required
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              slotProps={{ htmlInput: { maxLength: 140 } }}
            />

            {/* July 2026 Ban Shield & Content Format Bar */}
            <Box
              sx={{
                mt: 1.5,
                p: 1.5,
                borderRadius: 2,
                border: '1px solid',
                borderColor: form.has_real_human ? 'success.main' : 'divider',
                bgcolor: 'background.default'
              }}
            >
              <Stack
                direction="row"
                spacing={1}
                useFlexGap
                sx={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', mb: 1 }}
              >
                <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
                  <ShieldOutlinedIcon fontSize="small" color={form.has_real_human ? 'success' : 'warning'} />
                  <Typography variant="caption" sx={{ fontWeight: 800 }}>
                    Temmuz 2026 Ban Kalkanı &amp; İçerik Türü
                  </Typography>
                </Stack>
                <Chip
                  size="small"
                  color={form.has_real_human ? 'success' : 'warning'}
                  variant={form.has_real_human ? 'filled' : 'outlined'}
                  icon={
                    form.has_real_human ? (
                      <VerifiedUserOutlinedIcon fontSize="small" />
                    ) : (
                      <WarningAmberIcon fontSize="small" />
                    )
                  }
                  label={form.has_real_human ? 'Ban Kalkanı Aktif' : 'Animasyon/AI · Günlük maks. 1'}
                />
              </Stack>

              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                spacing={1.25}
                sx={{ alignItems: { xs: 'stretch', sm: 'center' }, flexWrap: 'wrap' }}
              >
                <FormControlLabel
                  sx={{ mr: 0.5 }}
                  control={
                    <Switch
                      size="small"
                      color="success"
                      checked={form.has_real_human}
                      onChange={(e) => {
                        const checked = e.target.checked
                        setForm((p) => ({
                          ...p,
                          has_real_human: checked,
                          content_format: checked
                            ? (p.content_format === 'animation_story' ? 'real_human_camera' : p.content_format)
                            : 'animation_story'
                        }))
                      }}
                    />
                  }
                  label={
                    <Typography variant="body2" sx={{ fontWeight: 650 }}>
                      Gerçek İnsan Yüzü / Sesi Var
                    </Typography>
                  }
                />

                <FormControl size="small" sx={{ minWidth: 215, flex: { sm: '1 1 215px' } }}>
                  <InputLabel>İçerik Formatı</InputLabel>
                  <Select
                    label="İçerik Formatı"
                    value={form.content_format}
                    onChange={(e) => {
                      const val = e.target.value
                      setForm((p) => ({
                        ...p,
                        content_format: val,
                        has_real_human: val === 'real_human_camera' || val === 'hybrid_gameplay'
                      }))
                    }}
                  >
                    <MenuItem value="real_human_camera">Gerçek Kamera</MenuItem>
                    <MenuItem value="hybrid_gameplay">Hibrit (Yüz + Canlı Oyun)</MenuItem>
                    <MenuItem value="animation_story">Animasyon / Mini Dizi</MenuItem>
                  </Select>
                </FormControl>

                <FormControlLabel
                  sx={{ mr: 0 }}
                  control={
                    <Switch
                      size="small"
                      color="primary"
                      checked={form.ai_disclosure}
                      onChange={(e) => setForm((p) => ({ ...p, ai_disclosure: e.target.checked }))}
                    />
                  }
                  label={
                    <Typography variant="body2">
                      YouTube AI İçerik Etiketi
                    </Typography>
                  }
                />
              </Stack>
            </Box>
          </Paper>

          {/* 2. Shared Media Upload */}
          <Paper variant="outlined" sx={{ p: 2, borderRadius: 2.5 }}>
            <Typography variant="overline" color="primary" sx={{ fontWeight: 800 }}>
              2. Ortak Video / Görsel (Cloudflare R2)
            </Typography>
            <Box
              sx={
                isSafeHttps(form.media_url)
                  ? {
                      mt: 1,
                      display: 'grid',
                      gridTemplateColumns: { xs: '1fr', sm: '190px minmax(0, 1fr)' },
                      gap: 2,
                      alignItems: 'start'
                    }
                  : { mt: 1 }
              }
            >
              {isSafeHttps(form.media_url) && (
                <Box
                  sx={{
                    position: 'relative',
                    width: '100%',
                    maxWidth: 190,
                    aspectRatio: '9 / 16',
                    maxHeight: 338,
                    borderRadius: 2,
                    overflow: 'hidden',
                    bgcolor: '#0c1915',
                    border: '1px solid',
                    borderColor: 'divider',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    mx: { xs: 'auto', sm: 0 }
                  }}
                >
                  <Chip
                    size="small"
                    label={mediaKind === 'video' ? '9:16 Video' : mediaKind === 'image' ? '9:16 Görsel' : '9:16 Önizleme'}
                    sx={{
                      position: 'absolute',
                      top: 6,
                      left: 6,
                      zIndex: 2,
                      height: 18,
                      bgcolor: 'rgba(12, 25, 21, 0.82)',
                      color: '#fff',
                      '& .MuiChip-label': { px: 0.65, fontSize: '0.62rem', fontWeight: 700 }
                    }}
                  />
                  {mediaKind === 'video' ? (
                    <video
                      src={form.media_url}
                      poster={isSafeHttps(form.cover_url) ? form.cover_url : undefined}
                      controls
                      playsInline
                      preload="metadata"
                      style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
                    />
                  ) : mediaKind === 'image' ? (
                    <img
                      src={form.media_url}
                      alt="Medya önizlemesi"
                      style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
                    />
                  ) : (
                    <Button
                      size="small"
                      href={form.media_url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Medya bağlantısını aç
                    </Button>
                  )}
                </Box>
              )}

              <Box sx={{ minWidth: 0 }}>
                <Box
                  onDragOver={(e) => {
                    e.preventDefault()
                    if (r2UploadReady) setDragOver(true)
                  }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={(e) => {
                    e.preventDefault()
                    setDragOver(false)
                    if (r2UploadReady) {
                      const file = e.dataTransfer?.files?.[0]
                      if (file) handleUploadFile(file)
                    }
                  }}
                  onClick={() => {
                    if (r2UploadReady && !uploading) fileRef.current?.click()
                  }}
                  sx={{
                    p: 1.75,
                    borderRadius: 2,
                    border: '2px dashed',
                    borderColor: dragOver ? 'secondary.main' : 'divider',
                    bgcolor: dragOver ? 'action.selected' : 'background.default',
                    cursor: r2UploadReady ? 'pointer' : 'not-allowed',
                    opacity: r2UploadReady ? 1 : 0.7,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 1.25,
                    flexWrap: 'wrap'
                  }}
                >
                  <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', minWidth: 0 }}>
                    {uploading ? (
                      <CircularProgress size={22} />
                    ) : (
                      <CloudUploadOutlinedIcon color="primary" />
                    )}
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="body2" sx={{ fontWeight: 700 }}>
                        Video veya görseli sürükleyip bırakın
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        MP4, MOV (150 MB) · JPG, PNG, WEBP (15 MB)
                      </Typography>
                    </Box>
                  </Stack>
                  <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
                    <Button
                      size="small"
                      variant="outlined"
                      disabled={!r2UploadReady || uploading}
                      onClick={(e) => {
                        e.stopPropagation()
                        fileRef.current?.click()
                      }}
                    >
                      Dosya Seç
                    </Button>
                    {form.media_url && (
                      <IconButton
                        size="small"
                        aria-label="Medyayı temizle"
                        onClick={(e) => {
                          e.stopPropagation()
                          setForm((p) => ({ ...p, media_url: '', media_type: '' }))
                          setUploadStatus('')
                        }}
                      >
                        <DeleteOutlineIcon fontSize="small" />
                      </IconButton>
                    )}
                  </Stack>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="video/mp4,video/quicktime,image/jpeg,image/png,image/webp"
                    hidden
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      e.target.value = ''
                      if (file) handleUploadFile(file)
                    }}
                  />
                </Box>

                {!r2UploadReady && (
                  <Alert severity="info" sx={{ mt: 1 }}>
                    Doğrudan R2 yükleme ortam değişkenleri eksik. Aşağıya doğrudan https:// bağlantısı yapıştırabilirsiniz.
                  </Alert>
                )}
                {uploadStatus && (
                  <Typography variant="caption" color="primary" sx={{ fontWeight: 600, mt: 0.75, display: 'block' }}>
                    {uploadStatus}
                  </Typography>
                )}

                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25} sx={{ mt: 1.5 }}>
                  <TextField
                    size="small"
                    fullWidth
                    label="Medya URL (https://)"
                    value={form.media_url}
                    onChange={(e) => {
                      const val = e.target.value
                      setForm((p) => ({
                        ...p,
                        media_url: val,
                        media_type: p.media_type || detectMediaType(val)
                      }))
                    }}
                  />
                  <FormControl size="small" sx={{ minWidth: 130 }}>
                    <InputLabel>Tür</InputLabel>
                    <Select
                      label="Tür"
                      value={form.media_type}
                      onChange={(e) => setForm((p) => ({ ...p, media_type: e.target.value }))}
                    >
                      <MenuItem value="">Otomatik</MenuItem>
                      <MenuItem value="video">Video</MenuItem>
                      <MenuItem value="image">Görsel</MenuItem>
                    </Select>
                  </FormControl>
                </Stack>
                <TextField
                  sx={{ mt: 1.25 }}
                  size="small"
                  fullWidth
                  label="Kapak Görseli URL (isteğe bağlı)"
                  value={form.cover_url}
                  onChange={(e) => setForm((p) => ({ ...p, cover_url: e.target.value }))}
                />
              </Box>
            </Box>
          </Paper>

          {/* 3. Shared Multi-Platform Caption Editor */}
          <Paper variant="outlined" sx={{ p: 2, borderRadius: 2.5 }}>
            <Stack
              direction="row"
              sx={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}
            >
              <Typography variant="overline" color="primary" sx={{ fontWeight: 800 }}>
                3. Ortak Açıklama (Tüm Platformlar)
              </Typography>
              <Stack direction="row" spacing={0.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
                <Chip
                  size="small"
                  label={`IG ${combinedCaptionLength}/${CAPTION_LIMITS.instagram_reels}`}
                  color={combinedCaptionLength > CAPTION_LIMITS.instagram_reels ? 'error' : 'default'}
                  variant="outlined"
                />
                <Chip
                  size="small"
                  label={`TT ${combinedCaptionLength}/${CAPTION_LIMITS.tiktok}`}
                  color={combinedCaptionLength > CAPTION_LIMITS.tiktok ? 'error' : 'default'}
                  variant="outlined"
                />
                <Chip
                  size="small"
                  label={`YT ${combinedCaptionLength}/${CAPTION_LIMITS.youtube_shorts}`}
                  color={combinedCaptionLength > CAPTION_LIMITS.youtube_shorts ? 'error' : 'default'}
                  variant="outlined"
                />
              </Stack>
            </Stack>

            <TextField
              sx={{ mt: 1.25 }}
              label="Ortak Açıklama (Tüm Platformlar)"
              multiline
              rows={4}
              fullWidth
              value={form.caption}
              onChange={(e) => setForm((p) => ({ ...p, caption: e.target.value }))}
              slotProps={{ htmlInput: { maxLength: 5000 } }}
            />
            <TextField
              sx={{ mt: 1.25 }}
              label="Ortak Hashtagler"
              size="small"
              fullWidth
              placeholder="#pinsetmantar #besiktas #mantar"
              value={form.hashtags}
              onChange={(e) => setForm((p) => ({ ...p, hashtags: e.target.value }))}
              slotProps={{ htmlInput: { maxLength: 600 } }}
            />

            <Stack
              direction="row"
              sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', mt: 1.25 }}
            >
              <FormControlLabel
                control={
                  <Switch
                    checked={form.useCustomCaptions}
                    onChange={(e) => setForm((p) => ({ ...p, useCustomCaptions: e.target.checked }))}
                  />
                }
                label="Platforma Özel Açıklama Kullan"
              />
            </Stack>

            {form.useCustomCaptions && (
              <Stack spacing={1} sx={{ mt: 1 }}>
                {form.target_platforms.map((pKey) => {
                  const limit = CAPTION_LIMITS[pKey] || 2200
                  const val = form.customCaptions[pKey] || ''
                  return (
                    <Accordion key={pKey} variant="outlined" disableGutters>
                      <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                          <Typography variant="body2" sx={{ fontWeight: 700 }}>
                            {POST_PLATFORM_LABELS[pKey]}
                          </Typography>
                          <Chip
                            size="small"
                            label={val.trim() ? `Özel · ${val.length}/${limit}` : 'Ortak metin kullanılıyor'}
                            color={val.trim() ? 'warning' : 'default'}
                            variant="outlined"
                            sx={{ height: 20 }}
                          />
                        </Stack>
                      </AccordionSummary>
                      <AccordionDetails>
                        <TextField
                          fullWidth
                          multiline
                          rows={3}
                          size="small"
                          label={`${PLATFORM_SHORT_LABELS[pKey]} özel açıklaması`}
                          placeholder="Boş bırakılırsa yukarıdaki ortak açıklama kullanılır."
                          value={val}
                          onChange={(e) => updateCustomCaption(pKey, e.target.value)}
                          slotProps={{ htmlInput: { maxLength: limit } }}
                        />
                      </AccordionDetails>
                    </Accordion>
                  )
                })}
              </Stack>
            )}

            <Divider sx={{ my: 1.5 }} />

            <Stack spacing={1}>
              <FormControlLabel
                control={
                  <Switch
                    color="secondary"
                    checked={form.syncYouTubeLive}
                    onChange={(e) => setForm((p) => ({ ...p, syncYouTubeLive: e.target.checked }))}
                  />
                }
                label="YouTube'da canlı açıklamayı da güncelle"
              />
              <Alert severity="info" variant="outlined">
                Instagram Reels ve TikTok resmi API&apos;leri yayınlandıktan sonra açıklama düzenlemeye izin vermez; bu değişiklik yalnızca panel kaydını ve (seçiliyse) YouTube Shorts canlı açıklamasını günceller.
              </Alert>
              {syncNotes.length > 0 && (
                <Alert severity="success" variant="outlined">
                  <Stack spacing={0.25}>
                    {syncNotes.map((n, i) => (
                      <Typography key={i} variant="caption">
                        {typeof n === 'string' ? n : `${PLATFORM_SHORT_LABELS[n.platform] || n.platform}: ${n.message || n.note}`}
                      </Typography>
                    ))}
                  </Stack>
                </Alert>
              )}
              <Button
                variant="outlined"
                color="secondary"
                disabled={savingCaption || !post?.id}
                startIcon={savingCaption ? <CircularProgress size={16} color="inherit" /> : <SyncAltIcon />}
                onClick={handleSaveSharedCaption}
                sx={{ alignSelf: 'flex-start' }}
              >
                Ortak Açıklamayı Kaydet
              </Button>
            </Stack>
          </Paper>

          {/* 4. Schedule & Platform Settings */}
          <Accordion variant="outlined" defaultExpanded>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Typography variant="subtitle2" color="primary" sx={{ fontWeight: 750 }}>
                4. Zamanlama &amp; Platform Ayarları
              </Typography>
            </AccordionSummary>
            <AccordionDetails>
              <Stack spacing={1.5}>
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25} sx={{ alignItems: { sm: 'flex-start' } }}>
                  <TextField
                    size="small"
                    type="datetime-local"
                    label="Yayın Tarihi & Saati (TRT)"
                    fullWidth
                    value={form.scheduled_at_input}
                    onChange={(e) => {
                      const val = e.target.value
                      setForm((p) => ({
                        ...p,
                        scheduled_at_input: val,
                        scheduled_date: val ? val.slice(0, 10) : p.scheduled_date
                      }))
                    }}
                    helperText={
                      form.scheduled_at_input
                        ? `Planlanan zaman: ${formatTrtDateTime(localInputToIso(form.scheduled_at_input))}`
                        : 'Boş bırakılırsa otomatik zamanlayıcı sırasına alınmaz (UTC+3 / Europe/Istanbul).'
                    }
                    slotProps={{ inputLabel: { shrink: true } }}
                  />
                  {form.scheduled_at_input && (
                    <Button
                      size="small"
                      variant="outlined"
                      onClick={() => setForm((p) => ({ ...p, scheduled_at_input: '' }))}
                      sx={{ mt: { sm: 0.25 }, whiteSpace: 'nowrap', flexShrink: 0 }}
                    >
                      Temizle
                    </Button>
                  )}
                </Stack>
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25}>
                  <TextField
                    size="small"
                    type="date"
                    label="Planlanan Tarih"
                    fullWidth
                    value={form.scheduled_date}
                    onChange={(e) => setForm((p) => ({ ...p, scheduled_date: e.target.value }))}
                    slotProps={{ inputLabel: { shrink: true } }}
                  />
                  <TextField
                    size="small"
                    type="number"
                    label="Hafta (1-52)"
                    fullWidth
                    value={form.week}
                    onChange={(e) => setForm((p) => ({ ...p, week: e.target.value }))}
                  />
                  <TextField
                    size="small"
                    type="number"
                    label="Gün (1-7)"
                    fullWidth
                    value={form.day}
                    onChange={(e) => setForm((p) => ({ ...p, day: e.target.value }))}
                  />
                </Stack>
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25}>
                  <TextField
                    size="small"
                    fullWidth
                    label="Kampanya Kodu (UTM)"
                    value={form.campaign_slug}
                    onChange={(e) => setForm((p) => ({ ...p, campaign_slug: e.target.value }))}
                  />
                  <TextField
                    size="small"
                    fullWidth
                    label="İçerik Kodu (slug)"
                    value={form.slug}
                    onChange={(e) => setForm((p) => ({ ...p, slug: e.target.value }))}
                  />
                </Stack>
                <TextField
                  size="small"
                  fullWidth
                  label="Yayın Bağlantısı (https://)"
                  value={form.live_url}
                  onChange={(e) => setForm((p) => ({ ...p, live_url: e.target.value }))}
                />
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25}>
                  <TextField
                    size="small"
                    fullWidth
                    label={`YouTube Shorts Başlığı (${form.youtube_title.length}/100)`}
                    value={form.youtube_title}
                    onChange={(e) => setForm((p) => ({ ...p, youtube_title: e.target.value }))}
                    slotProps={{ htmlInput: { maxLength: 100 } }}
                  />
                  <FormControl size="small" sx={{ minWidth: 160 }}>
                    <InputLabel>YT Gizlilik</InputLabel>
                    <Select
                      label="YT Gizlilik"
                      value={form.youtube_privacy}
                      onChange={(e) => setForm((p) => ({ ...p, youtube_privacy: e.target.value }))}
                    >
                      <MenuItem value="public">Herkese açık</MenuItem>
                      <MenuItem value="unlisted">Liste dışı</MenuItem>
                      <MenuItem value="private">Gizli</MenuItem>
                    </Select>
                  </FormControl>
                </Stack>
                <TextField
                  size="small"
                  fullWidth
                  label="YouTube Etiketleri (virgülle ayırın, isteğe bağlı)"
                  placeholder="pinset, mantar, beşiktaş, istiridye mantarı"
                  value={form.youtube_tags}
                  onChange={(e) => setForm((p) => ({ ...p, youtube_tags: e.target.value }))}
                  helperText={`${parseTagsInput(form.youtube_tags).length}/15 etiket`}
                />
                <Stack
                  direction={{ xs: 'column', sm: 'row' }}
                  spacing={1.25}
                  sx={{ alignItems: { sm: 'center' } }}
                >
                  <FormControl size="small" sx={{ minWidth: 200 }}>
                    <InputLabel>TikTok Modu</InputLabel>
                    <Select
                      label="TikTok Modu"
                      value={form.tiktok_mode}
                      onChange={(e) => setForm((p) => ({ ...p, tiktok_mode: e.target.value }))}
                    >
                      <MenuItem value="inbox">Taslak Kutusu (inbox)</MenuItem>
                      <MenuItem value="direct">Doğrudan Yayın (direct)</MenuItem>
                    </Select>
                  </FormControl>
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={form.instagram_share_to_feed}
                        onChange={(e) => setForm((p) => ({ ...p, instagram_share_to_feed: e.target.checked }))}
                      />
                    }
                    label="IG Akışta Paylaş"
                  />
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={form.featured_on_site}
                        onChange={(e) => setForm((p) => ({ ...p, featured_on_site: e.target.checked }))}
                      />
                    }
                    label="Sitede Öne Çıkar"
                  />
                </Stack>

                {isOwner && postizConnected && (
                  <Stack
                    direction={{ xs: 'column', sm: 'row' }}
                    spacing={1}
                    sx={{ alignItems: { sm: 'center' } }}
                  >
                    <TextField
                      size="small"
                      type="datetime-local"
                      label="Postiz Zamanlama"
                      fullWidth
                      value={scheduleAt}
                      onChange={(e) => setScheduleAt(e.target.value)}
                      slotProps={{ inputLabel: { shrink: true } }}
                    />
                    <Button
                      variant="outlined"
                      startIcon={<ScheduleIcon />}
                      onClick={() => {
                        if (!scheduleAt) {
                          onNotify('Önce zamanlama tarih ve saatini seçin.', 'warning')
                          return
                        }
                        const dt = new Date(scheduleAt)
                        if (Number.isNaN(dt.getTime())) {
                          onNotify('Geçerli bir zamanlama tarihi girin.', 'warning')
                          return
                        }
                        handleSaveAndPublish('postiz', dt.toISOString())
                      }}
                    >
                      Zamanla
                    </Button>
                  </Stack>
                )}
              </Stack>
            </AccordionDetails>
          </Accordion>

          {/* 5. Hook / Script */}
          <Accordion variant="outlined">
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Typography variant="subtitle2" color="primary" sx={{ fontWeight: 750 }}>
                5. Çekim &amp; Senaryo (Hook, Shot List, Script)
              </Typography>
            </AccordionSummary>
            <AccordionDetails>
              <Stack spacing={1.25}>
                <TextField
                  size="small"
                  multiline
                  rows={2}
                  fullWidth
                  label="İlk 3 saniye kancası (Hook)"
                  value={form.hook}
                  onChange={(e) => setForm((p) => ({ ...p, hook: e.target.value }))}
                />
                <TextField
                  size="small"
                  multiline
                  rows={3}
                  fullWidth
                  label="Görsel çekim notu / shot list"
                  value={form.visual_brief}
                  onChange={(e) => setForm((p) => ({ ...p, visual_brief: e.target.value }))}
                />
                <TextField
                  size="small"
                  multiline
                  rows={4}
                  fullWidth
                  label="Seslendirme / diyalog metni (Script)"
                  value={form.script}
                  onChange={(e) => setForm((p) => ({ ...p, script: e.target.value }))}
                />
              </Stack>
            </AccordionDetails>
          </Accordion>
        </Stack>
      </Box>

      {/* Footer */}
      <Stack
        direction="row"
        sx={{
          px: 2.5,
          py: 1.5,
          borderTop: 1,
          borderColor: 'divider',
          bgcolor: 'background.paper',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1.5,
          flexWrap: 'wrap',
          flexShrink: 0
        }}
      >
        <Button
          size="small"
          startIcon={<ContentCopyIcon />}
          onClick={async () => {
            const text = [form.caption.trim(), form.hashtags.trim()].filter(Boolean).join('\n\n')
            const ok = await copyToClipboard(text)
            onNotify(ok ? 'Açıklama ve hashtagler kopyalandı.' : 'Kopyalanamadı.', ok ? 'success' : 'error')
          }}
        >
          Kopyala
        </Button>

        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
          <Button
            variant="outlined"
            disabled={saving}
            startIcon={saving ? <CircularProgress size={16} color="inherit" /> : <SaveOutlinedIcon />}
            onClick={handleSavePost}
          >
            Gönderiyi Kaydet
          </Button>
          {isOwner && failedTargets.length > 0 && onRetryFailed && (
            <Button
              variant="outlined"
              color="error"
              disabled={Boolean(retryingKey) || saving}
              startIcon={retryingKey ? <CircularProgress size={16} color="inherit" /> : <ReplayIcon />}
              onClick={() => onRetryFailed(post, failedTargets)}
            >
              Hatalıları Yeniden Dene
            </Button>
          )}
          {isOwner && (
            <Button
              variant="contained"
              disabled={saving}
              startIcon={<SendRoundedIcon />}
              onClick={() => handleSaveAndPublish('auto')}
            >
              Kaydet &amp; Yayınla
            </Button>
          )}
        </Stack>
      </Stack>
    </Drawer>
  )
}

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Alert,
  Badge,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Snackbar,
  Stack,
  Tab,
  Tabs,
  Typography,
  useColorScheme
} from '@mui/material'
import AssessmentOutlinedIcon from '@mui/icons-material/AssessmentOutlined'
import VideoLibraryOutlinedIcon from '@mui/icons-material/VideoLibraryOutlined'
import TableChartOutlinedIcon from '@mui/icons-material/TableChartOutlined'
import ForumOutlinedIcon from '@mui/icons-material/ForumOutlined'
import CampaignIcon from '@mui/icons-material/Campaign'
import HubOutlinedIcon from '@mui/icons-material/HubOutlined'
import AccountBalanceWalletOutlinedIcon from '@mui/icons-material/AccountBalanceWalletOutlined'
import MailOutlinedIcon from '@mui/icons-material/MailOutlined'
import RefreshIcon from '@mui/icons-material/Refresh'
import OverviewReportsTab from './components/OverviewReportsTab'
import SeriesCatalogTab from './components/SeriesCatalogTab'
import PostsMetricsTab from './components/PostsMetricsTab'
import CommentsInboxTab from './components/CommentsInboxTab'
import ComposerDrawer from './components/ComposerDrawer'
import ChannelsTab from './components/ChannelsTab'
import ToolsTab from './components/ToolsTab'
import AdsTab from './components/AdsTab'
import FinanceQuotasTab from './components/FinanceQuotasTab'
import MailTab from './components/MailTab'
import {
  attachPinsetAuthListener,
  callSocial,
  deleteRemoteVideo,
  fetchAdsOverview,
  fetchComments,
  fetchFinanceOverview,
  fetchHubOverview,
  fetchMailOverview,
  runSchedulerNow,
  setupYoutubeBranding,
  syncR2Catalog
} from './api'
import {
  IG_PLATFORM_KEYS,
  PLATFORM_SHORT_LABELS,
  getFailedTargets,
  getPostTargets,
  hasProcessingInstagram,
  isInFlightStatus
} from './constants'

const THEME_STORAGE_KEY = 'pinset.admin.theme'

function checkStudioVisible() {
  if (typeof document === 'undefined') return false
  const sec = document.getElementById('social')
  const root = document.getElementById('social-mui-root')
  if (!sec || !root) return false
  return !sec.hidden && root.offsetWidth > 0
}

const EMPTY_SOCIAL = {
  owner: false,
  profiles: [],
  posts: [],
  connections: [],
  r2_upload_ready: false,
  oauth_env: {},
  api_env: {}
}

function normalizeSocialData(data) {
  return {
    owner: Boolean(data?.owner),
    profiles: Array.isArray(data?.profiles) ? data.profiles : [],
    posts: Array.isArray(data?.posts) ? data.posts : [],
    connections: Array.isArray(data?.connections) ? data.connections : [],
    r2_upload_ready: Boolean(data?.r2_upload_ready),
    oauth_env: data?.oauth_env || {},
    api_env: data?.api_env || {}
  }
}

function applyGlobalTheme(mode) {
  const safeMode = mode === 'light' ? 'light' : 'dark'
  document.documentElement.dataset.theme = safeMode
  try {
    localStorage.setItem(THEME_STORAGE_KEY, safeMode)
  } catch {
    // ignore storage errors
  }
  const btn = document.getElementById('theme-toggle')
  if (btn) {
    btn.setAttribute('aria-label', safeMode === 'dark' ? 'Açık temaya geç' : 'Koyu temaya geç')
    btn.setAttribute('title', safeMode === 'dark' ? 'Açık tema' : 'Koyu tema')
    btn.dataset.mode = safeMode
    const sun = btn.querySelector('[data-icon="sun"]')
    const moon = btn.querySelector('[data-icon="moon"]')
    if (sun) sun.style.display = safeMode === 'dark' ? 'block' : 'none'
    if (moon) moon.style.display = safeMode === 'light' ? 'block' : 'none'
  }
}

export default function App() {
  const queryClient = useQueryClient()
  const { mode, setMode } = useColorScheme()
  const activeMode = mode === 'light' ? 'light' : 'dark'

  const [authUser, setAuthUser] = useState(null)
  const [studioVisible, setStudioVisible] = useState(checkStudioVisible)
  const [syncingMetrics, setSyncingMetrics] = useState(false)
  const [metricsWarnings, setMetricsWarnings] = useState([])
  const [importingLive, setImportingLive] = useState(false)
  const [settingUpYoutube, setSettingUpYoutube] = useState(false)
  const [syncingCatalog, setSyncingCatalog] = useState(false)
  const [runningScheduler, setRunningScheduler] = useState(false)
  const [publishStage, setPublishStage] = useState('')
  const [retryingKey, setRetryingKey] = useState('')
  const prevInFlightCountRef = useRef(0)
  const autoMetricSyncDoneRef = useRef(false)

  const [activeTab, setActiveTab] = useState(() => {
    if (typeof window === 'undefined') return 'reports'
    const h = String(window.location.hash || '').toLowerCase()
    const qsTab = new URLSearchParams(window.location.search).get('tab')?.toLowerCase()
    if (h === '#finance' || h === '#social/finance' || qsTab === 'finance') return 'finance'
    if (h === '#mail' || h === '#social/mail' || qsTab === 'mail') return 'mail'
    if (qsTab && ['reports', 'catalog', 'posts', 'comments', 'ads', 'channels', 'finance', 'mail'].includes(qsTab)) {
      return qsTab
    }
    return 'reports'
  })
  const [channelEngine, setChannelEngine] = useState('oauth')
  const [channelsSubTab, setChannelsSubTab] = useState('connections')

  const [composerOpen, setComposerOpen] = useState(false)
  const [editingPost, setEditingPost] = useState(null)
  const [confirmState, setConfirmState] = useState(null)
  const [confirmBusy, setConfirmBusy] = useState(false)
  const [snack, setSnack] = useState({ open: false, message: '', severity: 'info' })

  const notify = useCallback((message, severity = 'info') => {
    setSnack({ open: true, message, severity })
  }, [])

  // Sync theme bidirectionally with global /admin/ .appbar toggle
  useEffect(() => {
    applyGlobalTheme(activeMode)
  }, [activeMode])

  useEffect(() => {
    const onThemeEvent = (e) => {
      const next = e?.detail?.mode === 'light' ? 'light' : 'dark'
      if (next !== mode) setMode(next)
    }
    window.addEventListener('pinset-theme-change', onThemeEvent)
    return () => window.removeEventListener('pinset-theme-change', onThemeEvent)
  }, [mode, setMode])

  // Track #social visibility & width so Recharts never mounts inside a 0x0 hidden tab
  useEffect(() => {
    if (typeof document === 'undefined') return undefined
    const update = () => setStudioVisible(checkStudioVisible())
    update()
    const sec = document.getElementById('social')
    const root = document.getElementById('social-mui-root')
    const mo = sec && typeof MutationObserver !== 'undefined' ? new MutationObserver(update) : null
    if (mo && sec) {
      mo.observe(sec, { attributes: true, attributeFilter: ['hidden', 'class', 'style'] })
    }
    const ro = root && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null
    if (ro && root) {
      ro.observe(root)
    }
    window.addEventListener('resize', update)
    return () => {
      mo?.disconnect()
      ro?.disconnect()
      window.removeEventListener('resize', update)
    }
  }, [])

  useEffect(() => {
    return attachPinsetAuthListener((account) => {
      setAuthUser(account)
      if (!account) {
        autoMetricSyncDoneRef.current = false
        queryClient.removeQueries()
        setComposerOpen(false)
        setEditingPost(null)
        setMetricsWarnings([])
      }
    })
  }, [queryClient])

  useEffect(() => {
    const syncHashTab = () => {
      const h = String(window.location.hash || '').toLowerCase()
      if (h === '#finance' || h === '#social/finance') {
        if (typeof window.pinsetSelectView === 'function') {
          window.pinsetSelectView('social', false, false)
        }
        setActiveTab('finance')
      } else if (h === '#mail' || h === '#social/mail') {
        if (typeof window.pinsetSelectView === 'function') {
          window.pinsetSelectView('social', false, false)
        }
        setActiveTab('mail')
      }
    }
    syncHashTab()
    const timerId = setTimeout(syncHashTab, 250)
    window.addEventListener('hashchange', syncHashTab)
    return () => {
      clearTimeout(timerId)
      window.removeEventListener('hashchange', syncHashTab)
    }
  }, [authUser])

  // Primary social query powered by @tanstack/react-query with automatic 6s polling while IG targets process
  const socialQuery = useQuery({
    queryKey: ['social'],
    enabled: Boolean(authUser),
    queryFn: async () => normalizeSocialData(await callSocial()),
    refetchInterval: (query) => {
      const posts = query.state.data?.posts || []
      return posts.some((p) => hasProcessingInstagram(p)) ? 6000 : false
    }
  })

  const hubQuery = useQuery({
    queryKey: ['hub'],
    enabled: Boolean(authUser),
    queryFn: fetchHubOverview
  })

  const commentsQuery = useQuery({
    queryKey: ['comments'],
    enabled: Boolean(authUser),
    queryFn: fetchComments
  })

  const adsQuery = useQuery({
    queryKey: ['ads'],
    enabled: Boolean(authUser),
    queryFn: fetchAdsOverview
  })

  const financeQuery = useQuery({
    queryKey: ['finance'],
    enabled: Boolean(authUser),
    queryFn: () => fetchFinanceOverview()
  })

  const mailQuery = useQuery({
    queryKey: ['mail'],
    enabled: Boolean(authUser),
    queryFn: () => fetchMailOverview()
  })

  const socialState = socialQuery.data || EMPTY_SOCIAL
  const hasInFlightIg = useMemo(
    () => Boolean(authUser && (socialState.posts || []).some((p) => hasProcessingInstagram(p))),
    [authUser, socialState.posts]
  )

  // Keep editingPost synchronized with fresh React Query data
  useEffect(() => {
    if (!editingPost?.id) return
    const updated = (socialState.posts || []).find((p) => p.id === editingPost.id)
    if (updated && updated !== editingPost) {
      setEditingPost(updated)
    }
  }, [socialState.posts, editingPost])

  // Notify when an in-flight Instagram upload finishes publishing
  useEffect(() => {
    const inFlightCount = (socialState.posts || []).filter((p) => hasProcessingInstagram(p)).length
    if (prevInFlightCountRef.current > 0 && inFlightCount === 0 && authUser) {
      notify('Instagram gönderi işleme durumu tamamlandı.', 'success')
    }
    prevInFlightCountRef.current = inFlightCount
  }, [socialState.posts, authUser, notify])

  // Observe legacy OAuth return banner populated by editor.js
  useEffect(() => {
    const el = document.getElementById('social-oauth-banner-text')
    if (!el) return
    const checkBanner = () => {
      const text = (el.textContent || '').trim()
      if (text) {
        setActiveTab('channels')
        setChannelsSubTab('connections')
        setChannelEngine('oauth')
        notify(text, text.toLowerCase().includes('tamamlanamadı') ? 'error' : 'success')
      }
    }
    checkBanner()
    const observer = new MutationObserver(checkBanner)
    observer.observe(el, { childList: true, characterData: true, subtree: true })
    return () => observer.disconnect()
  }, [notify])

  const refreshSocial = useCallback(async () => {
    const res = await socialQuery.refetch()
    if (res.error) throw res.error
    return res.data || EMPTY_SOCIAL
  }, [socialQuery])

  const mergeUpdatedPosts = useCallback(
    (updatedPosts) => {
      if (!Array.isArray(updatedPosts) || !updatedPosts.length) return
      queryClient.setQueryData(['social'], (prev) => {
        const base = prev || EMPTY_SOCIAL
        const byId = new Map((base.posts || []).map((p) => [p.id, p]))
        for (const updated of updatedPosts) {
          if (updated?.id) {
            const existing = byId.get(updated.id)
            byId.set(updated.id, existing ? { ...existing, ...updated } : updated)
          }
        }
        return { ...base, posts: [...byId.values()] }
      })
    },
    [queryClient]
  )

  const refreshAll = useCallback(async () => {
    try {
      const syncRes = await callSocial({ action: 'sync_metrics' })
      if (Array.isArray(syncRes?.posts) && syncRes.posts.length) {
        mergeUpdatedPosts(syncRes.posts)
      }
    } catch {
      // Continue refreshing cached/server queries even if live metrics sync fails
    }
    await Promise.allSettled([
      socialQuery.refetch(),
      hubQuery.refetch(),
      commentsQuery.refetch(),
      adsQuery.refetch(),
      financeQuery.refetch(),
      mailQuery.refetch()
    ])
  }, [mergeUpdatedPosts, socialQuery, hubQuery, commentsQuery, adsQuery, financeQuery, mailQuery])

  // One-shot silent metrics sync on login when any published IG/YT post has missing or stale views
  useEffect(() => {
    if (!authUser || autoMetricSyncDoneRef.current) return
    if (!socialQuery.isFetched) return
    const posts = socialState.posts || []
    if (!posts.length) return
    autoMetricSyncDoneRef.current = true

    const nowMs = Date.now()
    const fifteenMinMs = 15 * 60 * 1000
    const fiveMinMs = 5 * 60 * 1000
    const hasStaleMetrics = posts.some((post) => {
      const results = post?.publish_results || {}
      return Object.entries(results).some(([target, entry]) => {
        const extId = String(entry?.external_id || '').trim()
        if (!extId) return false
        const st = String(entry?.status || '').toLowerCase()
        const isPublished = st === 'published' || (!st && Boolean(entry?.ok))
        if (!isPublished) return false
        const isIg = IG_PLATFORM_KEYS.includes(target)
        const isYt = target === 'youtube_shorts'
        if (!isIg && !isYt) return false
        const fetchedMs = Date.parse(String(entry?.metrics?.fetched_at || ''))
        if (!Number.isFinite(fetchedMs) || (nowMs - fetchedMs) > fifteenMinMs) return true
        if (isIg && Number(entry?.metrics?.views || 0) === 0 && (nowMs - fetchedMs) > fiveMinMs) return true
        return false
      })
    })
    if (!hasStaleMetrics) return

    callSocial({ action: 'sync_metrics' })
      .then((res) => {
        if (!autoMetricSyncDoneRef.current) return
        if (Array.isArray(res?.posts) && res.posts.length) {
          mergeUpdatedPosts(res.posts)
        }
        queryClient.invalidateQueries({ queryKey: ['hub'] })
      })
      .catch(() => {
        // Silent auto-sync failure: user can trigger manual sync from header
      })
  }, [authUser, socialQuery.isFetched, socialState.posts, mergeUpdatedPosts, queryClient])

  const handleRunSchedulerNow = async () => {
    setRunningScheduler(true)
    try {
      const res = await runSchedulerNow()
      await refreshSocial()
      queryClient.invalidateQueries({ queryKey: ['hub'] })
      const parts = []
      const pubCount = Array.isArray(res?.published) ? res.published.length : Number(res?.published || res?.published_count || 0)
      const finCount = Array.isArray(res?.finalized) ? res.finalized.length : Number(res?.finalized || res?.finalized_count || 0)
      const chkCount = Number(res?.checked ?? res?.due_count ?? 0)
      if (pubCount > 0) parts.push(`${pubCount} yayına alındı`)
      if (finCount > 0) parts.push(`${finCount} IG tamamlandı`)
      if (res?.setup?.preuploaded) parts.push(`${res.setup.preuploaded} YT ön-yüklendi`)
      if (!pubCount && !finCount && chkCount >= 0) parts.push(`${chkCount} bekleyen kontrol edildi`)
      const errCount = Array.isArray(res?.errors) ? res.errors.length : 0
      if (errCount > 0) parts.push(`${errCount} hata`)
      notify(
        `Zamanlayıcı çalıştırıldı${parts.length ? ` · ${parts.join(' · ')}` : '.'}`,
        errCount > 0 ? 'warning' : 'success'
      )
    } catch (e) {
      notify(e.message || 'Zamanlayıcı çalıştırılamadı.', 'error')
    } finally {
      setRunningScheduler(false)
    }
  }

  const handleSyncR2Catalog = async () => {
    setSyncingCatalog(true)
    try {
      const res = await syncR2Catalog()
      if (Array.isArray(res?.posts)) {
        queryClient.setQueryData(['social'], (prev) => ({ ...(prev || EMPTY_SOCIAL), posts: res.posts }))
      } else {
        await refreshSocial()
      }
      queryClient.invalidateQueries({ queryKey: ['hub'] })
      const synced = res?.synced ?? (Array.isArray(res?.posts) ? res.posts.length : 6)
      const merged = Number(res?.merged_duplicates || 0)
      const warnings = [...new Set(Array.isArray(res?.warnings) ? res.warnings.filter(Boolean) : [])]
      const baseMsg = `${synced} R2 videosu senkronize edildi${merged > 0 ? ` · ${merged} duplike birleştirildi` : ''}.`
      notify(warnings.length ? `${baseMsg} Uyarı: ${warnings.join(' | ')}` : baseMsg, warnings.length ? 'warning' : 'success')
    } catch (e) {
      notify(e.message || 'R2 video kataloğu senkronize edilemedi.', 'error')
    } finally {
      setSyncingCatalog(false)
    }
  }

  const handleSetupYoutubeBranding = async () => {
    setSettingUpYoutube(true)
    try {
      const res = await setupYoutubeBranding()
      const warnings = Array.isArray(res?.warnings) ? res.warnings : []
      const doneParts = []
      if (res?.banner_updated) doneParts.push('Banner')
      if (res?.watermark_updated) doneParts.push('Watermark')
      if (res?.description_updated) doneParts.push('Açıklama')
      const baseMsg = doneParts.length
        ? `YouTube kanal markalaması güncellendi: ${doneParts.join(', ')}.`
        : (res?.note || 'YouTube kanal markalama işlemi tamamlandı.')
      const extraNote = res?.note && doneParts.length ? ` ${res.note}` : ''
      if (warnings.length) {
        notify(`${baseMsg} Uyarı: ${warnings[0]}${extraNote}`, res?.ok ? 'warning' : 'error')
      } else {
        notify(`${baseMsg}${extraNote}`, res?.ok === false ? 'warning' : 'success')
      }
    } catch (e) {
      notify(e.message || 'YouTube markalama API çağrısı başarısız.', 'error')
    } finally {
      setSettingUpYoutube(false)
    }
  }

  const handleImportLive = async () => {
    setImportingLive(true)
    try {
      const res = await callSocial({ action: 'import_live_posts' })
      if (Array.isArray(res?.posts)) {
        queryClient.setQueryData(['social'], (prev) => ({ ...(prev || EMPTY_SOCIAL), posts: res.posts }))
      } else {
        await refreshSocial()
      }
      queryClient.invalidateQueries({ queryKey: ['hub'] })
      const merged = Number(res?.merged_duplicates || 0)
      const warnings = [...new Set(Array.isArray(res?.warnings) ? res.warnings.filter(Boolean) : [])]
      const msg = `Canlı senkron: ${res?.imported ?? 0} yeni, ${res?.updated ?? 0} güncellendi${merged > 0 ? ` · ${merged} duplike birleştirildi` : ''}.`
      notify(warnings.length ? `${msg} Uyarı: ${warnings.join(' | ')}` : msg, warnings.length ? 'warning' : 'success')
    } catch (e) {
      notify(e.message || 'Canlı gönderiler çekilemedi.', 'error')
    } finally {
      setImportingLive(false)
    }
  }

  const handleSyncMetrics = async (singleId = undefined) => {
    setSyncingMetrics(true)
    try {
      const payload = singleId ? { action: 'sync_metrics', id: singleId } : { action: 'sync_metrics' }
      const res = await callSocial(payload)
      if (Array.isArray(res?.posts) && res.posts.length) {
        mergeUpdatedPosts(res.posts)
      } else {
        await refreshSocial()
      }
      queryClient.invalidateQueries({ queryKey: ['hub'] })
      const count = res?.updated_count ?? 0
      const finalized = Array.isArray(res?.finalized_targets) ? res.finalized_targets : []
      const warnings = [...new Set(Array.isArray(res?.warnings) ? res.warnings.filter(Boolean) : [])]
      setMetricsWarnings(warnings)
      const finPrefix = finalized.length
        ? `${finalized.map((f) => PLATFORM_SHORT_LABELS[f.target] || f.target).join(', ')} yayına alındı (${finalized.length}) · `
        : ''
      if (warnings.length) {
        notify(`${finPrefix}${count} gönderi güncellendi · Uyarı: ${warnings.slice(0, 3).join(' | ')}`, 'warning')
      } else {
        notify(`${finPrefix}${count} gönderinin metrikleri yenilendi.`, 'success')
      }
    } catch (e) {
      notify(e.message || 'Metrikler yenilenemedi.', 'error')
    } finally {
      setSyncingMetrics(false)
    }
  }

  const runPublishFlow = async ({ targets, mode: pubMode, scheduleAt, savePayload, existingPostId }) => {
    let targetId = existingPostId
    const hasIgTarget = (targets || []).some((t) => IG_PLATFORM_KEYS.includes(t))
    try {
      if (savePayload) {
        setPublishStage("R2'ye yükleniyor...")
        const saved = await callSocial(savePayload)
        const savedPost = saved?.id ? saved : saved?.post
        if (!savedPost?.id) throw new Error('Gönderi kaydedilemedi.')
        targetId = savedPost.id
        setEditingPost(savedPost)
      }

      if (targetId && hasIgTarget && !scheduleAt) {
        setPublishStage('Instagram konteyneri hazırlanıyor...')
        queryClient.setQueryData(['social'], (prev) => {
          const base = prev || EMPTY_SOCIAL
          return {
            ...base,
            posts: (base.posts || []).map((p) => {
              if (p.id !== targetId) return p
              const nextResults = { ...(p.publish_results || {}) }
              for (const t of targets) {
                if (IG_PLATFORM_KEYS.includes(t)) {
                  nextResults[t] = { ...(nextResults[t] || {}), status: 'uploading', ok: false }
                }
              }
              return { ...p, publish_results: nextResults }
            })
          }
        })
      }

      const payload = {
        action: 'publish_multi',
        id: targetId,
        targets,
        mode: pubMode || 'auto'
      }
      if (scheduleAt) payload.schedule_at = scheduleAt
      const res = await callSocial(payload)
      await refreshSocial()
      queryClient.invalidateQueries({ queryKey: ['hub'] })
      if (res?.skipped_all) {
        notify(res?.note || 'Seçili tüm platformlarda bu gönderi zaten yayında — tekrar paylaşılmadı.', 'info')
        return
      }
      const entries = Object.entries(res?.results || {})
      const publishedList = entries
        .filter(([, r]) => r?.ok && r?.status === 'published')
        .map(([p]) => PLATFORM_SHORT_LABELS[p] || p)
      const preparingList = entries
        .filter(([, r]) => r?.ok && isInFlightStatus(r?.status))
        .map(([p]) => PLATFORM_SHORT_LABELS[p] || p)
      const draftList = entries
        .filter(([, r]) => r?.ok && ['inbox', 'inbox_draft', 'draft'].includes(r?.status))
        .map(([p]) => PLATFORM_SHORT_LABELS[p] || p)
      const scheduledList = entries
        .filter(([, r]) => r?.ok && r?.status === 'scheduled')
        .map(([p]) => PLATFORM_SHORT_LABELS[p] || p)
      const failList = entries
        .filter(([, r]) => !r?.ok)
        .map(([p, r]) => `${PLATFORM_SHORT_LABELS[p] || p}: ${r?.error || 'hata'}`)
      const skippedList = Array.isArray(res?.skipped_targets)
        ? res.skipped_targets.map((p) => PLATFORM_SHORT_LABELS[p] || p)
        : []
      const modeLabel = res?.mode_used === 'postiz' ? 'Postiz' : 'Doğrudan API'
      const parts = []
      if (publishedList.length) parts.push(`Yayında: ${publishedList.join(', ')}`)
      if (scheduledList.length) parts.push(`Planlandı: ${scheduledList.join(', ')}`)
      if (draftList.length) parts.push(`Taslak kutusunda: ${draftList.join(', ')}`)
      if (preparingList.length) {
        parts.push(`Hazırlanıyor (${preparingList.join(', ')} — 6 sn'de bir otomatik kontrol edilecek)`)
      }
      if (failList.length) parts.push(`Hata: ${failList.join(' | ')}`)
      if (skippedList.length) parts.push(`Atlanan (yayında): ${skippedList.join(', ')}`)
      if (res?.note && !preparingList.length) parts.push(res.note)
      const msg = `${modeLabel} · ${parts.length ? parts.join(' · ') : 'Sonuç alınamadı.'}`
      const onlyFailed = failList.length > 0 && !publishedList.length && !scheduledList.length && !draftList.length && !preparingList.length
      const severity = onlyFailed
        ? 'error'
        : (failList.length > 0 || preparingList.length > 0)
          ? 'warning'
          : 'success'
      notify(msg, severity)
    } catch (err) {
      await refreshSocial().catch(() => {})
      throw err
    } finally {
      setPublishStage('')
    }
  }

  const handleRequestPublishFromDrawer = ({ title, targets, skippedTargets = [], processingTargets = [], mode: pubMode, scheduleAt, savePayload }) => {
    const freshTargets = targets.filter((t) => !processingTargets.includes(t))
    const labels = freshTargets.map((t) => PLATFORM_SHORT_LABELS[t] || t).join(', ')
    const procLabels = processingTargets.map((t) => PLATFORM_SHORT_LABELS[t] || t).join(', ')
    const skippedLabels = skippedTargets.map((t) => PLATFORM_SHORT_LABELS[t] || t).join(', ')
    const lines = []
    if (procLabels) lines.push(`İşlemi kontrol edilip tamamlanacak: ${procLabels}`)
    if (labels) lines.push(`Yayınlanacak: ${labels}`)
    if (skippedLabels) lines.push(`Zaten yayında (atlanacak): ${skippedLabels}`)
    setConfirmState({
      title: scheduleAt ? 'Gönderiyi Zamanla' : 'Kaydet & Yayınla',
      message: scheduleAt
        ? `"${title}" kaydedilip ${new Date(scheduleAt).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul' })} zamanına planlansın mı?\n${lines.join('\n')}`
        : `"${title}" için işlem başlatılsın mı?\n${lines.join('\n')}`,
      confirmLabel: scheduleAt ? 'Zamanla' : (procLabels && !labels ? 'Kontrol Et & Yayınla' : 'Yayınla'),
      danger: false,
      onConfirm: () => runPublishFlow({ targets, mode: pubMode, scheduleAt, savePayload })
    })
  }

  const handlePublishRow = (post) => {
    const allTargets = getPostTargets(post)
    const isEntryPublished = (entry) => Boolean(entry?.ok && (!entry?.status || entry?.status === 'published'))
    const skippedTargets = allTargets.filter((t) => isEntryPublished(post?.publish_results?.[t]))
    const processingTargets = allTargets.filter((t) => isInFlightStatus(post?.publish_results?.[t]?.status))
    const freshTargets = allTargets.filter(
      (t) => !isEntryPublished(post?.publish_results?.[t]) && !isInFlightStatus(post?.publish_results?.[t]?.status)
    )
    const targets = [...processingTargets, ...freshTargets]
    if (!targets.length) {
      notify('Bu gönderi seçili tüm platformlarda zaten yayında.', 'info')
      return
    }
    const freshLabels = freshTargets.map((t) => PLATFORM_SHORT_LABELS[t] || t).join(', ')
    const procLabels = processingTargets.map((t) => PLATFORM_SHORT_LABELS[t] || t).join(', ')
    const skippedLabels = skippedTargets.map((t) => PLATFORM_SHORT_LABELS[t] || t).join(', ')
    const lines = []
    if (procLabels) lines.push(`İşlemi kontrol edilip tamamlanacak: ${procLabels}`)
    if (freshLabels) lines.push(`Yayınlanacak: ${freshLabels}`)
    if (skippedLabels) lines.push(`Zaten yayında (atlanacak): ${skippedLabels}`)
    setConfirmState({
      title: 'Çoklu Yayın Onayı',
      message: `"${post.title}" için işlem başlatılsın mı?\n${lines.join('\n')}`,
      confirmLabel: procLabels && !freshLabels ? 'Kontrol Et & Yayınla' : 'Yayınla',
      danger: false,
      onConfirm: () => runPublishFlow({ targets, mode: 'auto', existingPostId: post.id })
    })
  }

  const handleRetryFailedTargets = async (post, specificTargets = null) => {
    const failedTargets = Array.isArray(specificTargets) && specificTargets.length
      ? specificTargets
      : getFailedTargets(post)
    if (!post?.id || !failedTargets.length) return
    const key = `${post.id}:${failedTargets.join(',')}`
    setRetryingKey(key)
    try {
      await runPublishFlow({ targets: failedTargets, mode: 'auto', existingPostId: post.id })
    } catch (err) {
      notify(err?.message || 'Yeniden deneme başarısız oldu.', 'error')
    } finally {
      setRetryingKey('')
    }
  }

  const handleDeleteRemoteVideo = (post, platform = 'youtube_shorts') => {
    const extId = post?.publish_results?.[platform]?.external_id || ''
    const label = PLATFORM_SHORT_LABELS[platform] || platform
    setConfirmState({
      title: `${label}'tan Kalıcı Olarak Sil`,
      message: `"${post.title}" videosu ${label} hesabınızdan kalıcı olarak silinecek${extId ? ` (ID: ${extId})` : ''}.\nPanel kaydı korunur, yalnızca ${label} bağlantısı kaldırılır. Devam edilsin mi?`,
      confirmLabel: "YouTube'dan Sil",
      danger: true,
      onConfirm: async () => {
        const res = await deleteRemoteVideo({ id: post.id, platform })
        await refreshSocial()
        queryClient.invalidateQueries({ queryKey: ['hub'] })
        const note = res?.already_gone
          ? `${label} videosu zaten silinmişti; panel bağlantısı temizlendi.`
          : `${label} videosu silindi${res?.deleted_id ? ` (${res.deleted_id})` : ''}.`
        notify(note, 'success')
      }
    })
  }

  const handleDeletePost = (post) => {
    setConfirmState({
      title: 'Gönderiyi Sil',
      message: `"${post.title}" gönderisi kalıcı olarak silinsin mi?`,
      confirmLabel: 'Sil',
      danger: true,
      onConfirm: async () => {
        await callSocial({ action: 'delete_post', id: post.id })
        await refreshSocial()
        queryClient.invalidateQueries({ queryKey: ['hub'] })
        notify('Gönderi silindi.', 'info')
      }
    })
  }

  const handleTriggerWebhook = (post) => {
    setConfirmState({
      title: 'Webhook Tetikle',
      message: `"${post.title}" gönderisi için yapılandırılmış webhook çağrılsın mı?`,
      confirmLabel: 'Gönder',
      danger: false,
      onConfirm: async () => {
        await callSocial({ action: 'trigger_webhook', id: post.id })
        await refreshSocial()
        notify('Webhook başarıyla tetiklendi.', 'success')
      }
    })
  }

  const executeConfirm = async () => {
    if (!confirmState?.onConfirm) return
    setConfirmBusy(true)
    try {
      await confirmState.onConfirm()
      setConfirmState(null)
    } catch (e) {
      notify(e.message || 'İşlem tamamlanamadı.', 'error')
    } finally {
      setConfirmBusy(false)
    }
  }

  const openChannelsTab = useCallback(() => {
    setActiveTab('channels')
    setChannelsSubTab('connections')
    setChannelEngine('oauth')
  }, [])

  const handlePlanOrEditVideo = useCallback((catalogItem, matchedPost) => {
    if (matchedPost) {
      setEditingPost(matchedPost)
    } else {
      setEditingPost({
        title: catalogItem.title || '',
        slug: catalogItem.id || '',
        campaign_slug: catalogItem.id || '',
        media_url: catalogItem.cdn_url || '',
        media_type: 'video',
        platform: 'instagram_reels',
        target_platforms: ['instagram_reels', 'youtube_shorts'],
        status: 'taslak',
        pillar: catalogItem.category === 'diziler' ? 'Karakter Skeçi' : 'Oyun vs Gerçek'
      })
    }
    setComposerOpen(true)
  }, [])

  const postizConnected = Boolean(
    (socialState.connections || []).some((c) => c.provider === 'postiz' && c.connected)
  )

  const unrepliedCommentsCount = Number(
    commentsQuery.data?.summary?.unreplied ?? commentsQuery.data?.summary?.unanswered ?? 0
  )

  const financeAlertsCount = Number(
    financeQuery.data?.summary?.alerts_count ?? (Array.isArray(financeQuery.data?.alerts) ? financeQuery.data.alerts.length : 0)
  )

  const globalRefreshing =
    socialQuery.isFetching ||
    hubQuery.isFetching ||
    commentsQuery.isFetching ||
    adsQuery.isFetching ||
    financeQuery.isFetching ||
    mailQuery.isFetching

  return (
    <Box sx={{ width: '100%', minWidth: 0 }}>
      {/* Studio Header */}
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1.25}
        sx={{
          justifyContent: 'space-between',
          alignItems: { xs: 'flex-start', sm: 'center' },
          flexWrap: 'wrap',
          gap: 1.5,
          mb: 1.5
        }}
      >
        <Box>
          <Typography variant="overline" color="primary" sx={{ fontWeight: 800 }}>
            Pinset Komuta Merkezi v2 · MUI v9
          </Typography>
          <Typography variant="h5">Raporlar, Diziler, Yayın, Yorum, Reklam, Finans &amp; E-Posta</Typography>
        </Box>
        <Button
          size="small"
          variant="outlined"
          disabled={!authUser || globalRefreshing}
          startIcon={globalRefreshing ? <CircularProgress size={16} color="inherit" /> : <RefreshIcon />}
          onClick={() => {
            refreshAll()
              .then(() => notify('Tüm komuta merkezi verileri yenilendi.', 'success'))
              .catch((e) => notify(e.message, 'error'))
          }}
        >
          Yenile
        </Button>
      </Stack>

      {/* 8 Unified Scrollable Tabs */}
      <Tabs
        value={activeTab}
        onChange={(_, v) => setActiveTab(v)}
        variant="scrollable"
        scrollButtons="auto"
        sx={{ borderBottom: 1, borderColor: 'divider', mb: 2 }}
      >
        <Tab
          value="reports"
          icon={<AssessmentOutlinedIcon fontSize="small" />}
          iconPosition="start"
          label="Raporlar"
        />
        <Tab
          value="catalog"
          icon={<VideoLibraryOutlinedIcon fontSize="small" />}
          iconPosition="start"
          label="Diziler & Videolar"
        />
        <Tab
          value="posts"
          icon={<TableChartOutlinedIcon fontSize="small" />}
          iconPosition="start"
          label="Gönderiler & Takvim"
        />
        <Tab
          value="comments"
          icon={
            <Badge
              badgeContent={unrepliedCommentsCount}
              color="warning"
              max={99}
              invisible={unrepliedCommentsCount <= 0}
            >
              <ForumOutlinedIcon fontSize="small" />
            </Badge>
          }
          iconPosition="start"
          label="Yorumlar"
        />
        <Tab
          value="ads"
          icon={<CampaignIcon fontSize="small" />}
          iconPosition="start"
          label="Reklamlar"
        />
        <Tab
          value="channels"
          icon={<HubOutlinedIcon fontSize="small" />}
          iconPosition="start"
          label="Kanallar & Araçlar"
        />
        <Tab
          value="finance"
          icon={
            <Badge
              badgeContent={financeAlertsCount}
              color="warning"
              max={99}
              invisible={financeAlertsCount <= 0}
            >
              <AccountBalanceWalletOutlinedIcon fontSize="small" />
            </Badge>
          }
          iconPosition="start"
          label="Finans & Limitler"
        />
        <Tab
          value="mail"
          icon={<MailOutlinedIcon fontSize="small" />}
          iconPosition="start"
          label="E-Posta"
        />
      </Tabs>

      {!authUser ? (
        <Alert severity="info">Pinset Komuta Merkezi verilerini görmek için Google hesabınızla giriş yapın.</Alert>
      ) : (
        <>
          {socialQuery.error && (
            <Alert severity="error" variant="outlined" sx={{ mb: 2 }}>
              Sosyal veriler yüklenemedi: {socialQuery.error.message}
            </Alert>
          )}

          {activeTab === 'reports' && (
            <OverviewReportsTab
              hubData={hubQuery.data}
              hubLoading={hubQuery.isFetching}
              hubError={hubQuery.error?.message || ''}
              adsData={adsQuery.data}
              commentsData={commentsQuery.data}
              socialPosts={socialState.posts}
              chartsReady={studioVisible}
              onRefreshAll={refreshAll}
              onNavigateTab={(tab) => setActiveTab(tab)}
              onOpenDraft={(draftPost) => {
                setEditingPost(draftPost)
                setComposerOpen(true)
              }}
            />
          )}

          {activeTab === 'catalog' && (
            <SeriesCatalogTab
              catalog={hubQuery.data?.catalog || []}
              loading={hubQuery.isFetching}
              error={hubQuery.error?.message || ''}
              posts={socialState.posts}
              onRefresh={() => hubQuery.refetch()}
              onPlanOrEditVideo={handlePlanOrEditVideo}
            />
          )}

          {activeTab === 'posts' && (
            <PostsMetricsTab
              posts={socialState.posts}
              profiles={socialState.profiles}
              isOwner={socialState.owner}
              syncingMetrics={syncingMetrics}
              metricsWarnings={metricsWarnings}
              onSyncMetrics={handleSyncMetrics}
              importingLive={importingLive}
              onImportLive={handleImportLive}
              syncingCatalog={syncingCatalog}
              onSyncR2Catalog={handleSyncR2Catalog}
              runningScheduler={runningScheduler}
              onRunSchedulerNow={handleRunSchedulerNow}
              autoPolling={hasInFlightIg}
              onOpenChannels={openChannelsTab}
              onNewPost={() => {
                setEditingPost(null)
                setComposerOpen(true)
              }}
              onEditPost={(post) => {
                setEditingPost(post)
                setComposerOpen(true)
              }}
              onPublishPost={handlePublishRow}
              onRetryFailed={handleRetryFailedTargets}
              retryingKey={retryingKey}
              onDeletePost={handleDeletePost}
              onDeleteRemoteVideo={handleDeleteRemoteVideo}
              onTriggerWebhook={handleTriggerWebhook}
              onNotify={notify}
            />
          )}

          {activeTab === 'comments' && (
            <CommentsInboxTab
              data={commentsQuery.data}
              loading={commentsQuery.isFetching}
              error={commentsQuery.error?.message || ''}
              isOwner={socialState.owner}
              onRefresh={() => commentsQuery.refetch()}
              onNotify={notify}
            />
          )}

          {activeTab === 'ads' && (
            <AdsTab
              posts={socialState.posts}
              externalData={adsQuery.data}
              externalLoading={adsQuery.isFetching}
              externalError={adsQuery.error?.message || ''}
              chartsReady={studioVisible}
              onExternalRefresh={async () => {
                const res = await adsQuery.refetch()
                if (res.error) throw res.error
                return res.data
              }}
              onOpenChannels={openChannelsTab}
              onConfirm={setConfirmState}
              onNotify={notify}
            />
          )}

          {activeTab === 'channels' && (
            <Stack spacing={2}>
              <Tabs
                value={channelsSubTab}
                onChange={(_, v) => setChannelsSubTab(v)}
                sx={{ borderBottom: 1, borderColor: 'divider' }}
              >
                <Tab value="connections" label="Kanallar & OAuth" />
                <Tab value="tools" label="UTM & JSON Araçları (Zod v4)" />
              </Tabs>
              {channelsSubTab === 'connections' ? (
                <ChannelsTab
                  state={socialState}
                  initialEngine={channelEngine}
                  settingUpYoutube={settingUpYoutube}
                  externalServiceGroups={financeQuery.data?.external_service_groups}
                  onOpenFinance={() => setActiveTab('finance')}
                  onSetupYoutubeBranding={handleSetupYoutubeBranding}
                  onRefresh={refreshSocial}
                  onConfirm={setConfirmState}
                  onNotify={notify}
                />
              ) : (
                <ToolsTab
                  onRefresh={async () => {
                    await refreshSocial()
                    queryClient.invalidateQueries({ queryKey: ['hub'] })
                  }}
                  onNotify={notify}
                />
              )}
            </Stack>
          )}

          {activeTab === 'finance' && (
            <FinanceQuotasTab
              data={financeQuery.data}
              loading={financeQuery.isFetching}
              error={financeQuery.error?.message || ''}
              isOwner={socialState.owner}
              chartsReady={studioVisible}
              onRefresh={() => financeQuery.refetch()}
              onConfirm={setConfirmState}
              onNotify={notify}
            />
          )}

          {activeTab === 'mail' && (
            <MailTab
              data={mailQuery.data}
              loading={mailQuery.isFetching}
              error={mailQuery.error?.message || ''}
              isOwner={socialState.owner}
              onRefresh={() => mailQuery.refetch()}
              onConfirm={setConfirmState}
              onNotify={notify}
            />
          )}
        </>
      )}

      {/* Composer & Shared Caption Drawer */}
      <ComposerDrawer
        open={composerOpen}
        post={editingPost}
        isOwner={socialState.owner}
        r2UploadReady={socialState.r2_upload_ready}
        postizConnected={postizConnected}
        publishStage={publishStage}
        onClose={() => setComposerOpen(false)}
        onSaved={async (savedPost, closeDrawer) => {
          await refreshSocial()
          queryClient.invalidateQueries({ queryKey: ['hub'] })
          if (savedPost?.id) setEditingPost(savedPost)
          if (closeDrawer) setComposerOpen(false)
        }}
        onRequestPublish={handleRequestPublishFromDrawer}
        onRetryFailed={handleRetryFailedTargets}
        retryingKey={retryingKey}
        onNotify={notify}
      />

      {/* Confirmation Dialog (NO window.confirm) */}
      <Dialog
        open={Boolean(confirmState)}
        onClose={() => !confirmBusy && setConfirmState(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>{confirmState?.title}</DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ whiteSpace: 'pre-line' }}>
            {confirmState?.message}
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button disabled={confirmBusy} onClick={() => setConfirmState(null)}>
            Vazgeç
          </Button>
          <Button
            variant="contained"
            color={confirmState?.danger ? 'error' : 'primary'}
            disabled={confirmBusy}
            startIcon={confirmBusy ? <CircularProgress size={16} color="inherit" /> : undefined}
            onClick={executeConfirm}
          >
            {confirmState?.confirmLabel || 'Onayla'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Snackbar Feedback */}
      <Snackbar
        open={snack.open}
        autoHideDuration={snack.severity === 'warning' || snack.severity === 'error' ? 8000 : 4500}
        onClose={() => setSnack((s) => ({ ...s, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert
          severity={snack.severity}
          variant="filled"
          onClose={() => setSnack((s) => ({ ...s, open: false }))}
          sx={{ width: '100%' }}
        >
          {snack.message}
        </Alert>
      </Snackbar>
    </Box>
  )
}

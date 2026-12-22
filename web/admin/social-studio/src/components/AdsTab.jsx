import { useCallback, useEffect, useMemo, useState } from 'react'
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
  InputLabel,
  Link,
  MenuItem,
  Paper,
  Select,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography
} from '@mui/material'
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis
} from 'recharts'
import RefreshIcon from '@mui/icons-material/Refresh'
import CampaignIcon from '@mui/icons-material/Campaign'
import HubOutlinedIcon from '@mui/icons-material/HubOutlined'
import PauseCircleOutlineIcon from '@mui/icons-material/PauseCircleOutlined'
import PlayCircleOutlineIcon from '@mui/icons-material/PlayCircleOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import AddIcon from '@mui/icons-material/Add'
import OpenInNewIcon from '@mui/icons-material/OpenInNew'
import PaidOutlinedIcon from '@mui/icons-material/PaidOutlined'
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined'
import GroupsOutlinedIcon from '@mui/icons-material/GroupsOutlined'
import TouchAppOutlinedIcon from '@mui/icons-material/TouchAppOutlined'
import QueryStatsOutlinedIcon from '@mui/icons-material/QueryStatsOutlined'
import SmartDisplayOutlinedIcon from '@mui/icons-material/SmartDisplayOutlined'
import AccountBalanceWalletOutlinedIcon from '@mui/icons-material/AccountBalanceWalletOutlined'
import LayersOutlinedIcon from '@mui/icons-material/LayersOutlined'
import {
  createPausedReelAd,
  fetchAdsOverview,
  updateAdBudget,
  updateAdStatus,
  updateGoogleCampaignBudget,
  updateGoogleCampaignStatus
} from '../api'
import { computeUtm, formatCompactNumber, getPlatformPublishInfo, isSafeHttps } from '../constants'

const DEFAULT_MISSING_PERMISSIONS = [
  'ads_read',
  'ads_management',
  'instagram_manage_insights'
]

const DEFAULT_KNOWN_IDS = {
  portfolio_id: '1847831342188581',
  ad_account_id: 'act_1505473848188480',
  page_id: '1504405679429157',
  ig_handle: '@pinset.mantar'
}

const DEFAULT_SETUP_STEPS = [
  'Meta Business Suite > İşletme Ayarları > Sistem Kullanıcıları bölümüne gidin (Portfolio: 1847831342188581).',
  'PINSET için bir Sistem Kullanıcısı oluşturup reklam hesabına (act_1505473848188480), sayfaya (1504405679429157) ve @pinset.mantar Instagram hesabına tam yetki atayın.',
  'ads_read, ads_management ve instagram_manage_insights izinleriyle süresiz (never-expiring) bir erişim anahtarı üretin.',
  'Bu anahtarı Netlify ortam değişkenlerine pinset_meta_admin_api_key (tercih edilen) veya META_ADS_ACCESS_TOKEN olarak ekleyin ve yeniden yayınlayın (sohbete veya Git deposuna yapıştırmayın).',
  'Ardından bu sekmedeki Yenile butonuna basarak canlı kampanya, harcama ve taslak reklam yönetimini açın.'
]

function formatTokenSourceLabel(src) {
  const s = String(src || '').trim()
  if (!s) return ''
  if (s === 'pinset_meta_admin_api_key') return 'Sistem Anahtarı · pinset_meta_admin_api_key'
  if (s === 'PINSET_META_ADMIN_API_KEY') return 'Sistem Anahtarı · PINSET_META_ADMIN_API_KEY'
  if (s === 'META_ADS_ACCESS_TOKEN') return 'Ortam · META_ADS_ACCESS_TOKEN'
  if (s === 'META_SYSTEM_USER_TOKEN') return 'Sistem · META_SYSTEM_USER_TOKEN'
  if (s === 'instagram') return 'Instagram OAuth'
  if (s === 'META_ACCESS_TOKEN') return 'Ortam · META_ACCESS_TOKEN'
  return s
}

function formatUsd(val) {
  if (val === null || val === undefined || val === '') return '—'
  const n = Number(val)
  if (!Number.isFinite(n)) return '—'
  return `$${n.toFixed(2)}`
}

function formatPercent(val) {
  if (val === null || val === undefined || val === '') return '—'
  const n = Number(val)
  if (!Number.isFinite(n)) return '—'
  return `%${n.toFixed(2)}`
}

function formatCount(val) {
  if (val === null || val === undefined || val === '') return '—'
  const n = Number(val)
  if (!Number.isFinite(n)) return '—'
  return formatCompactNumber(n)
}

function isTrafficReelAdset(adset) {
  if (!adset || typeof adset !== 'object') return false
  const goal = String(adset.optimization_goal || '').toUpperCase()
  const dest = String(adset.destination_type || '').toUpperCase()
  return goal !== 'VISIT_INSTAGRAM_PROFILE' && dest !== 'INSTAGRAM_PROFILE'
}

function pickPreferredTrafficReelAdset(adsets) {
  if (!Array.isArray(adsets) || !adsets.length) return null
  const candidates = adsets.filter(isTrafficReelAdset)
  if (!candidates.length) return adsets[0]
  const score = (as) => {
    const goal = String(as?.optimization_goal || '').toUpperCase()
    const positions = Array.isArray(as?.targeting?.instagram_positions)
      ? as.targeting.instagram_positions.map((p) => String(p || '').toLowerCase())
      : []
    let s = 0
    if (goal === 'LANDING_PAGE_VIEWS') s += 3
    else if (goal === 'LINK_CLICKS') s += 2
    if (positions.includes('reels')) s += 2
    return s
  }
  return [...candidates].sort((a, b) => score(b) - score(a))[0] || candidates[0]
}

function normalizeBudgetUsd(adset) {
  if (!adset) return null
  if (adset.daily_budget_usd !== undefined && adset.daily_budget_usd !== null && adset.daily_budget_usd !== '') {
    const n = Number(adset.daily_budget_usd)
    return Number.isFinite(n) ? n : null
  }
  if (adset.daily_budget !== undefined && adset.daily_budget !== null && adset.daily_budget !== '') {
    const n = Number(adset.daily_budget)
    if (!Number.isFinite(n)) return null
    // Meta Graph API returns daily_budget in cents (e.g. 500 -> $5.00)
    return n >= 100 && Number.isInteger(n) ? n / 100 : n
  }
  return null
}

function getStatusChipProps(status) {
  const s = String(status || '').toUpperCase()
  if (s === 'ACTIVE') return { color: 'success', label: 'ACTIVE' }
  if (s === 'PAUSED' || s === 'CAMPAIGN_PAUSED' || s === 'ADSET_PAUSED') return { color: 'default', label: s }
  if (s === 'IN_PROCESS' || s === 'PENDING_REVIEW' || s === 'PREAPPROVED') return { color: 'warning', label: s }
  if (s === 'DISAPPROVED' || s === 'WITH_ISSUES' || s === 'ARCHIVED') return { color: 'error', label: s }
  return { color: 'default', label: s || 'BİLİNMİYOR' }
}

function getLearningChipProps(adset) {
  const raw =
    typeof adset?.learning_stage === 'string'
      ? adset.learning_stage
      : adset?.learning_stage_info?.status || ''
  const s = String(raw || '').toUpperCase()
  if (!s) return null
  if (s === 'SUCCESS') return { color: 'success', label: 'Öğrenme Tamam' }
  if (s === 'LEARNING') return { color: 'info', label: 'Öğrenme Fazında' }
  if (s === 'FAIL' || s === 'LEARNING_LIMITED') return { color: 'warning', label: 'Öğrenme Sınırlı' }
  return { color: 'default', label: s }
}

function pickInsight(obj, keys) {
  if (!obj || typeof obj !== 'object') return null
  for (const k of keys) {
    if (obj[k] !== undefined && obj[k] !== null && obj[k] !== '') return obj[k]
  }
  return null
}

function shortDate(dateStr) {
  const s = String(dateStr || '')
  const m = /^\d{4}-(\d{2})-(\d{2})$/.exec(s)
  return m ? `${m[2]}/${m[1]}` : s
}

function formatMoney(val, currency = 'USD', maxDecimals = 2) {
  if (val === null || val === undefined || val === '') return '—'
  const n = Number(val)
  if (!Number.isFinite(n)) return '—'
  const sym = currency === 'TRY' ? '₺' : currency === 'EUR' ? '€' : '$'
  if (currency === 'TRY') {
    const decimals = n > 0 && n < 0.01 ? Math.max(maxDecimals, 4) : maxDecimals
    return `${sym}${n.toLocaleString('tr-TR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: decimals
    })}`
  }
  return `${sym}${n.toFixed(2)}`
}

function isCampaignTotalBudget(camp) {
  if (!camp || typeof camp !== 'object') return false
  const period = String(camp.budget_period || '').toUpperCase()
  const total = Number(camp.total_budget || 0)
  const daily = Number(camp.daily_budget || 0)
  return period === 'CUSTOM_PERIOD' || (total > 0 && daily <= 0)
}

const TOOLTIP_STYLE = {
  backgroundColor: 'var(--mui-palette-background-paper)',
  border: '1px solid var(--mui-palette-divider)',
  borderRadius: 8,
  color: 'var(--mui-palette-text-primary)',
  fontSize: 12
}

const DEFAULT_GOOGLE_ADS_STEPS = [
  'Google Cloud Console (pinset-mushroom-empire) -> Google Ads API -> Access levels ekranından Explorer (veya Basic) erişimini etkinleştirin.',
  'Hedef reklam hesabı kimliğini (tiresiz 10 hane, örn. 6306333245) Netlify ortam değişkenlerine GOOGLE_ADS_CUSTOMER_ID olarak ekleyin.',
  'GOOGLE_ADS_USE_YT_OAUTH=1 ve GOOGLE_ADS_ENABLE_SCOPE=1 ekleyip yayını yenileyin, ardından Kanallar sekmesinden YouTube / Google hesabını yeniden bağlayın.'
]

export default function AdsTab({
  posts = [],
  externalData,
  externalLoading,
  externalError,
  chartsReady = true,
  onExternalRefresh,
  onOpenChannels,
  onConfirm,
  onNotify
}) {
  const [subTab, setSubTab] = useState('all')
  const [localLoading, setLocalLoading] = useState(true)
  const [localError, setLocalError] = useState('')
  const [localData, setLocalData] = useState(null)

  const usesExternal = onExternalRefresh !== undefined
  const data = usesExternal ? externalData : localData
  const loading = usesExternal ? Boolean(externalLoading) : localLoading
  const error = usesExternal ? (externalError || '') : localError

  // Meta Budget edit dialog state
  const [budgetTarget, setBudgetTarget] = useState(null)
  const [budgetInput, setBudgetInput] = useState('')
  const [budgetConfirmed, setBudgetConfirmed] = useState(false)
  const [budgetBusy, setBudgetBusy] = useState(false)
  const [budgetError, setBudgetError] = useState('')

  // Google Budget edit dialog state
  const [googleBudgetTarget, setGoogleBudgetTarget] = useState(null)
  const [googleBudgetInput, setGoogleBudgetInput] = useState('')
  const [googleBudgetConfirmed, setGoogleBudgetConfirmed] = useState(false)
  const [googleBudgetBusy, setGoogleBudgetBusy] = useState(false)
  const [googleBudgetError, setGoogleBudgetError] = useState('')

  // Create paused reel ad dialog state
  const [reelDialogOpen, setReelDialogOpen] = useState(false)
  const [selectedPostId, setSelectedPostId] = useState('')
  const [selectedAdsetId, setSelectedAdsetId] = useState('')
  const [igMediaIdInput, setIgMediaIdInput] = useState('')
  const [adName, setAdName] = useState('')
  const [utmUrl, setUtmUrl] = useState('')
  const [createBusy, setCreateBusy] = useState(false)
  const [createError, setCreateError] = useState('')

  const loadOverview = useCallback(async (showToast = false) => {
    if (usesExternal) {
      try {
        await onExternalRefresh()
        if (showToast) onNotify?.('Reklam verileri yenilendi.', 'success')
      } catch (e) {
        onNotify?.(e.message || 'Reklam verileri alınamadı.', 'error')
      }
      return
    }
    setLocalLoading(true)
    setLocalError('')
    try {
      const res = await fetchAdsOverview()
      setLocalData(res || { connected: false })
      if (showToast) {
        onNotify?.('Meta Ads verileri yenilendi.', 'success')
      }
    } catch (e) {
      setLocalError(e.message || 'Meta Ads verileri alınamadı.')
    } finally {
      setLocalLoading(false)
    }
  }, [usesExternal, onExternalRefresh, onNotify])

  useEffect(() => {
    if (!usesExternal) {
      loadOverview(false)
    }
  }, [usesExternal, loadOverview])

  const igPublishedPosts = useMemo(() => {
    return (posts || []).filter((p) => {
      const info = getPlatformPublishInfo(p, 'instagram_reels')
      return info.state === 'published'
    })
  }, [posts])

  const ytCandidatePosts = useMemo(() => {
    return (posts || [])
      .filter((p) => getPlatformPublishInfo(p, 'youtube_shorts').state === 'published')
      .map((p) => {
        const entry = getPlatformPublishInfo(p, 'youtube_shorts')?.entry || {}
        const m = entry.metrics || {}
        return {
          id: p.id,
          title: p.platform_overrides?.youtube_title || p.title || p.slug,
          url: entry.url || '',
          views: Number(m.views || 0),
          likes: Number(m.likes || 0),
          comments: Number(m.comments || 0)
        }
      })
      .sort((a, b) => b.views - a.views)
  }, [posts])

  const metaDailySeries = useMemo(() => {
    const rows = Array.isArray(data?.daily_series) ? data.daily_series : []
    return rows.map((r) => ({
      date: r.date,
      label: shortDate(r.date),
      spend: Number(r.spend || 0),
      clicks: Number(r.link_clicks ?? r.inline_link_clicks ?? r.clicks ?? 0),
      video_views: Number(r.video_views || 0)
    }))
  }, [data?.daily_series])

  const googleAds = data?.google_ads || { configured: false, api_version: 'v26' }
  const googleDailySeries = useMemo(() => {
    const rows = Array.isArray(googleAds?.daily_series) ? googleAds.daily_series : []
    return rows.map((r) => ({
      date: r.date,
      label: shortDate(r.date),
      spend: Number(r.spend || 0),
      clicks: Number(r.clicks || 0),
      video_views: Number(r.video_views || 0)
    }))
  }, [googleAds?.daily_series])
  const googleCampaigns = useMemo(
    () => (Array.isArray(googleAds?.campaigns) ? googleAds.campaigns : []),
    [googleAds?.campaigns]
  )
  const googleSummary = googleAds?.summary || null
  const googleCurrency = googleSummary?.currency || googleAds?.currency || 'TRY'
  const googleTotalBudgetTotal = Number(googleSummary?.total_budget_total || 0)
  const googleDailyBudgetTotal = Number(googleSummary?.daily_budget_total || 0)
  const googleUsesOnlyTotalBudget = googleTotalBudgetTotal > 0 && googleDailyBudgetTotal <= 0
  const googleUsesMixedBudget = googleTotalBudgetTotal > 0 && googleDailyBudgetTotal > 0
  const googleIsCustomerNotEnabled = /CUSTOMER_NOT_ENABLED/i.test(String(googleAds?.error_code || ''))
  const googleSteps = Array.isArray(googleAds?.setup_steps) && googleAds.setup_steps.length
    ? googleAds.setup_steps
    : DEFAULT_GOOGLE_ADS_STEPS

  const combinedDailySeries = useMemo(() => {
    const map = new Map()
    for (const r of metaDailySeries) {
      if (!r?.date) continue
      const existing = map.get(r.date) || {
        date: r.date,
        label: shortDate(r.date),
        meta_clicks: 0,
        google_clicks: 0,
        meta_views: 0,
        google_views: 0,
        meta_spend: 0,
        google_spend: 0
      }
      existing.meta_clicks += Number(r.clicks || 0)
      existing.meta_views += Number(r.video_views || 0)
      existing.meta_spend += Number(r.spend || 0)
      map.set(r.date, existing)
    }
    for (const r of googleDailySeries) {
      if (!r?.date) continue
      const existing = map.get(r.date) || {
        date: r.date,
        label: shortDate(r.date),
        meta_clicks: 0,
        google_clicks: 0,
        meta_views: 0,
        google_views: 0,
        meta_spend: 0,
        google_spend: 0
      }
      existing.google_clicks += Number(r.clicks || 0)
      existing.google_views += Number(r.video_views || 0)
      existing.google_spend += Number(r.spend || 0)
      map.set(r.date, existing)
    }
    return [...map.values()].sort((a, b) => a.date.localeCompare(b.date))
  }, [metaDailySeries, googleDailySeries])

  const campaigns = useMemo(
    () => (Array.isArray(data?.campaigns) ? data.campaigns : []),
    [data]
  )
  const adsets = useMemo(
    () => (Array.isArray(data?.adsets) ? data.adsets : []),
    [data]
  )
  const ads = useMemo(
    () => (Array.isArray(data?.ads) ? data.ads : []),
    [data]
  )
  const adInsightsById = useMemo(() => {
    const map = new Map()
    const list = Array.isArray(data?.insights?.by_ad) ? data.insights.by_ad : []
    for (const row of list) {
      if (row?.ad_id) map.set(String(row.ad_id), row)
    }
    return map
  }, [data])

  const selectedAdset = useMemo(
    () => adsets.find((as) => as.id === selectedAdsetId) || null,
    [adsets, selectedAdsetId]
  )

  const handleOpenBudgetDialog = (adset) => {
    const current = normalizeBudgetUsd(adset)
    setBudgetTarget(adset)
    setBudgetInput(current !== null ? current.toFixed(2) : '5.00')
    setBudgetConfirmed(false)
    setBudgetError('')
  }

  const parsedBudget = Number(budgetInput)
  const currentBudget = normalizeBudgetUsd(budgetTarget)
  const budgetValid = Number.isFinite(parsedBudget) && parsedBudget >= 1 && parsedBudget <= 50
  const budgetIncreasePct =
    budgetValid && currentBudget !== null && currentBudget > 0
      ? ((parsedBudget - currentBudget) / currentBudget) * 100
      : 0
  const isLargeIncrease = budgetIncreasePct > 25

  const handleSaveBudget = async () => {
    if (!budgetTarget?.id || !budgetValid || !budgetConfirmed) return
    setBudgetBusy(true)
    setBudgetError('')
    try {
      const res = await updateAdBudget({
        adset_id: budgetTarget.id,
        daily_budget_usd: Number(parsedBudget.toFixed(2)),
        confirm_budget: true
      })
      if (res?.ok === false && res?.requires_confirmation) {
        const msg = res.message || 'Bütçe değişikliği onay gerektiriyor.'
        setBudgetError(msg)
        onNotify?.(msg, 'warning')
        return
      }
      setBudgetTarget(null)
      onNotify?.(
        res?.warning
          ? `Bütçe ${formatUsd(parsedBudget)}/gün yapıldı · ${res.warning}`
          : `Reklam seti bütçesi ${formatUsd(parsedBudget)}/gün olarak güncellendi.`,
        res?.warning ? 'warning' : 'success'
      )
      await loadOverview(false)
    } catch (e) {
      const msg = e.message || 'Bütçe güncellenemedi.'
      setBudgetError(msg)
      onNotify?.(msg, 'error')
    } finally {
      setBudgetBusy(false)
    }
  }

  const handleToggleStatus = (entity, label) => {
    if (!entity?.id) return
    const current = String(entity.status || entity.effective_status || '').toUpperCase()
    const nextStatus = current === 'ACTIVE' ? 'PAUSED' : 'ACTIVE'
    const actionText = nextStatus === 'PAUSED' ? 'Duraklat' : 'Başlat'
    const execute = async () => {
      await updateAdStatus({ entity_id: entity.id, status: nextStatus })
      onNotify?.(`${label} durumu ${nextStatus} olarak güncellendi.`, 'success')
      await loadOverview(false)
    }
    if (onConfirm) {
      onConfirm({
        title: `${label} — ${actionText}`,
        message:
          nextStatus === 'ACTIVE'
            ? `"${entity.name || entity.id}" ACTIVE durumuna alınacak ve harcama başlayabilir. Devam edilsin mi?`
            : `"${entity.name || entity.id}" PAUSED durumuna alınacak. Devam edilsin mi?`,
        confirmLabel: actionText,
        danger: false,
        onConfirm: execute
      })
    } else {
      execute().catch((e) => onNotify?.(e.message || 'Durum güncellenemedi.', 'error'))
    }
  }

  const handleToggleGoogleStatus = (camp) => {
    if (!camp?.id) return
    const current = String(camp.status || '').toUpperCase()
    const nextStatus = current === 'ENABLED' ? 'PAUSED' : 'ENABLED'
    const actionText = nextStatus === 'PAUSED' ? 'Duraklat' : 'Başlat'
    const execute = async () => {
      await updateGoogleCampaignStatus({ campaign_id: camp.id, status: nextStatus })
      onNotify?.(`Google Ads kampanyası ${nextStatus} olarak güncellendi.`, 'success')
      await loadOverview(false)
    }
    if (onConfirm) {
      onConfirm({
        title: `Google / YouTube Kampanyası — ${actionText}`,
        message:
          nextStatus === 'ENABLED'
            ? `"${camp.name || camp.id}" ENABLED durumuna alınacak ve harcama başlayabilir. Devam edilsin mi?`
            : `"${camp.name || camp.id}" PAUSED durumuna alınacak. Devam edilsin mi?`,
        confirmLabel: actionText,
        danger: false,
        onConfirm: execute
      })
    } else {
      execute().catch((e) => onNotify?.(e.message || 'Google Ads durumu güncellenemedi.', 'error'))
    }
  }

  const handleOpenGoogleBudgetDialog = (camp) => {
    const usesTotal = isCampaignTotalBudget(camp)
    const currentAmt = usesTotal ? Number(camp?.total_budget || 0) : Number(camp?.daily_budget || 0)
    setGoogleBudgetTarget({
      ...camp,
      budgetType: usesTotal ? 'total' : 'daily',
      currentAmount: currentAmt
    })
    setGoogleBudgetInput(currentAmt > 0 ? currentAmt.toFixed(2) : '500.00')
    setGoogleBudgetConfirmed(false)
    setGoogleBudgetError('')
  }

  const parsedGoogleBudget = Number(googleBudgetInput)
  const googleBudgetValid = Number.isFinite(parsedGoogleBudget) && parsedGoogleBudget >= 1 && parsedGoogleBudget <= 5000
  const googleBudgetCurrency = googleBudgetTarget?.currency || googleCurrency

  const handleSaveGoogleBudget = async () => {
    if (!googleBudgetTarget?.budget_resource_name || !googleBudgetValid || !googleBudgetConfirmed) return
    setGoogleBudgetBusy(true)
    setGoogleBudgetError('')
    try {
      await updateGoogleCampaignBudget({
        budget_resource_name: googleBudgetTarget.budget_resource_name,
        amount: Number(parsedGoogleBudget.toFixed(2)),
        budget_type: googleBudgetTarget.budgetType
      })
      setGoogleBudgetTarget(null)
      onNotify?.(
        `Google Ads ${googleBudgetTarget.budgetType === 'total' ? 'toplam' : 'günlük'} bütçesi ${formatMoney(parsedGoogleBudget, googleBudgetCurrency)} olarak güncellendi.`,
        'success'
      )
      await loadOverview(false)
    } catch (e) {
      const msg = e.message || 'Google Ads bütçesi güncellenemedi.'
      setGoogleBudgetError(msg)
      onNotify?.(msg, 'error')
    } finally {
      setGoogleBudgetBusy(false)
    }
  }

  const extractIgMediaId = (post) => {
    if (!post) return ''
    const igEntry = getPlatformPublishInfo(post, 'instagram_reels')?.entry || null
    return String(
      igEntry?.media_id || igEntry?.external_id || igEntry?.post_id || igEntry?.id || ''
    ).trim()
  }

  const handleOpenReelDialog = () => {
    const firstPost = igPublishedPosts[0] || null
    const preferredAdset = pickPreferredTrafficReelAdset(adsets)
    setSelectedPostId(firstPost?.id || '')
    setSelectedAdsetId(preferredAdset?.id || '')
    setIgMediaIdInput(extractIgMediaId(firstPost))
    setAdName(firstPost ? `AD_${firstPost.slug || firstPost.campaign_slug || firstPost.title}`.slice(0, 120) : '')
    setUtmUrl(
      firstPost
        ? computeUtm('instagram', firstPost.campaign_slug || firstPost.slug || 'reel', 'paid_social')
        : 'https://pinsetmantar.com/game/?utm_source=instagram&utm_medium=paid_social'
    )
    setCreateError('')
    setReelDialogOpen(true)
  }

  const handleSelectReelPost = (postId) => {
    setSelectedPostId(postId)
    const p = igPublishedPosts.find((item) => item.id === postId)
    if (p) {
      setIgMediaIdInput(extractIgMediaId(p))
      setAdName(`AD_${p.slug || p.campaign_slug || p.title}`.slice(0, 120))
      setUtmUrl(computeUtm('instagram', p.campaign_slug || p.slug || 'reel', 'paid_social'))
    }
  }

  const handleCreatePausedReel = async () => {
    const mediaId = igMediaIdInput.trim()
    if (!selectedAdsetId || !adName.trim() || !mediaId) {
      const msg = 'Lütfen reklam seti, reklam adı ve Instagram Media ID girin.'
      setCreateError(msg)
      onNotify?.(msg, 'warning')
      return
    }
    if (utmUrl.trim() && !isSafeHttps(utmUrl)) {
      const msg = 'UTM bağlantısı geçerli bir https:// adresi olmalıdır.'
      setCreateError(msg)
      onNotify?.(msg, 'warning')
      return
    }
    setCreateBusy(true)
    setCreateError('')
    try {
      const res = await createPausedReelAd({
        adset_id: selectedAdsetId,
        name: adName.trim().slice(0, 120),
        ig_media_id: mediaId,
        utm_url: utmUrl.trim() || undefined
      })
      setReelDialogOpen(false)
      onNotify?.(
        `Taslak reklam (PAUSED) oluşturuldu${res?.ad_id ? ` · ID: ${res.ad_id}` : ''}.`,
        'success'
      )
      await loadOverview(false)
    } catch (e) {
      const msg = e.message || 'Taslak reklam oluşturulamadı.'
      setCreateError(msg)
      onNotify?.(msg, 'error')
    } finally {
      setCreateBusy(false)
    }
  }

  const connected = Boolean(data?.connected)

  // Summary insights extraction (no fabricated defaults)
  const insightsToday = data?.insights_today || data?.insights?.today || data?.summary?.today || null
  const insights7d = data?.insights_7d || data?.insights?.last_7d || data?.summary?.last_7d || data?.summary || null

  const kpiCards = [
    {
      label: 'Bugün Harcama',
      value: formatUsd(pickInsight(insightsToday, ['spend', 'spend_usd'])),
      sub: 'Günlük canlı',
      icon: <PaidOutlinedIcon fontSize="small" sx={{ color: 'primary.main' }} />
    },
    {
      label: 'Son 7 Gün Harcama',
      value: formatUsd(pickInsight(insights7d, ['spend', 'spend_usd'])),
      sub: 'Toplam 7g',
      icon: <PaidOutlinedIcon fontSize="small" sx={{ color: 'secondary.main' }} />
    },
    {
      label: 'Gösterim',
      value: formatCount(pickInsight(insights7d, ['impressions'])),
      sub: 'Son 7 gün',
      icon: <VisibilityOutlinedIcon fontSize="small" sx={{ color: 'text.secondary' }} />
    },
    {
      label: 'Erişim',
      value: formatCount(pickInsight(insights7d, ['reach'])),
      sub: 'Tekil kişi',
      icon: <GroupsOutlinedIcon fontSize="small" sx={{ color: 'text.secondary' }} />
    },
    {
      label: 'Bağlantı Tıklaması',
      value: formatCount(pickInsight(insights7d, ['inline_link_clicks', 'link_clicks', 'clicks'])),
      sub: 'Son 7 gün',
      icon: <TouchAppOutlinedIcon fontSize="small" sx={{ color: 'primary.main' }} />
    },
    {
      label: 'CTR / CPC / CPM',
      value: [
        formatPercent(pickInsight(insights7d, ['ctr'])),
        formatUsd(pickInsight(insights7d, ['cpc'])),
        formatUsd(pickInsight(insights7d, ['cpm']))
      ].join(' · '),
      sub: 'Verimlilik (7g)',
      compact: true,
      icon: <QueryStatsOutlinedIcon fontSize="small" sx={{ color: 'text.secondary' }} />
    }
  ]

  const missingPerms = Array.isArray(data?.missing_permissions) && data.missing_permissions.length
    ? data.missing_permissions
    : DEFAULT_MISSING_PERMISSIONS

  const setupSteps = Array.isArray(data?.setup_steps) && data.setup_steps.length
    ? data.setup_steps
    : DEFAULT_SETUP_STEPS

  const ids = {
    portfolio_id: data?.portfolio_id || DEFAULT_KNOWN_IDS.portfolio_id,
    ad_account_id: data?.account_id || data?.configured_account_id || DEFAULT_KNOWN_IDS.ad_account_id,
    page_id: data?.page_id || DEFAULT_KNOWN_IDS.page_id,
    ig_handle: data?.ig_user_id ? `@pinset.mantar (${data.ig_user_id})` : DEFAULT_KNOWN_IDS.ig_handle
  }

  const graphVersion = data?.graph_version || data?.api_version || 'v23.0'
  const topAmountSpent = data?.amount_spent_usd ?? data?.account?.amount_spent_usd ?? null
  const topBalance = data?.account_balance_usd ?? data?.account?.account_balance_usd ?? data?.account?.balance_usd ?? null
  const metaViews14d = useMemo(
    () => metaDailySeries.reduce((sum, r) => sum + Number(r.video_views || 0), 0),
    [metaDailySeries]
  )
  const combinedActiveCampaigns = useMemo(() => {
    const metaActive = campaigns.filter((c) => String(c.status || '').toUpperCase() === 'ACTIVE').length
    const gActive = googleCampaigns.filter((c) => String(c.status || '').toUpperCase() === 'ENABLED').length
    return { active: metaActive + gActive, total: campaigns.length + googleCampaigns.length }
  }, [campaigns, googleCampaigns])

  const combinedKpiCards = [
    {
      label: 'Meta Harcama (7g)',
      value: formatUsd(pickInsight(insights7d, ['spend', 'spend_usd'])),
      sub: `Toplam: ${formatUsd(topAmountSpent)} · Bakiye: ${formatUsd(topBalance)}`,
      icon: <PaidOutlinedIcon fontSize="small" sx={{ color: 'primary.main' }} />
    },
    {
      label: 'Google Harcama (14g)',
      value: formatMoney(googleSummary?.total_spend, googleCurrency),
      sub: googleUsesOnlyTotalBudget
        ? `Kalan: ${formatMoney(googleSummary?.remaining_total_budget, googleCurrency)}`
        : `Kalan: ${formatMoney(googleSummary?.remaining_daily_budget, googleCurrency)}`,
      icon: <AccountBalanceWalletOutlinedIcon fontSize="small" sx={{ color: 'secondary.main' }} />
    },
    {
      label: 'Toplam Gösterim',
      value: formatCount(
        (Number(pickInsight(insights7d, ['impressions']) || 0)) +
        (Number(googleSummary?.total_impressions || 0))
      ),
      sub: 'Meta 7g + Google 14g',
      icon: <VisibilityOutlinedIcon fontSize="small" sx={{ color: 'text.secondary' }} />
    },
    {
      label: 'Toplam Tıklama',
      value: formatCount(
        (Number(pickInsight(insights7d, ['inline_link_clicks', 'link_clicks', 'clicks']) || 0)) +
        (Number(googleSummary?.total_clicks || 0))
      ),
      sub: 'Meta 7g + Google 14g',
      icon: <TouchAppOutlinedIcon fontSize="small" sx={{ color: 'primary.main' }} />
    },
    {
      label: 'Toplam Video İzlenme',
      value: formatCount(metaViews14d + Number(googleSummary?.total_video_views || 0)),
      sub: 'Meta 14g + Google 14g',
      icon: <SmartDisplayOutlinedIcon fontSize="small" sx={{ color: 'secondary.main' }} />
    },
    {
      label: 'Aktif Kampanyalar',
      value: `${combinedActiveCampaigns.active} / ${combinedActiveCampaigns.total}`,
      sub: `Meta: ${campaigns.length} · Google: ${googleCampaigns.length}`,
      icon: <LayersOutlinedIcon fontSize="small" sx={{ color: 'text.secondary' }} />
    }
  ]

  const renderGoogleCampaignCard = (camp, showPlatformChip = false) => {
    const campCurrency = camp.currency || googleCurrency
    const usesTotalBudget = isCampaignTotalBudget(camp)
    const budgetLabel = usesTotalBudget
      ? `Toplam: ${formatMoney(camp.total_budget, campCurrency)}`
      : `Günlük: ${formatMoney(camp.daily_budget, campCurrency)}`
    const isEnabled = String(camp.status || '').toUpperCase() === 'ENABLED'
    const hasBudgetResource = Boolean(camp.budget_resource_name)
    return (
      <Paper key={`google-${camp.id}`} variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.25} sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', md: 'center' } }}>
          <Box sx={{ minWidth: 0, width: '100%' }}>
            <Stack direction="row" spacing={0.75} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
              {showPlatformChip && (
                <Chip size="small" color="secondary" variant="outlined" label="Google / YouTube" sx={{ height: 22 }} />
              )}
              <Typography variant="subtitle2" sx={{ fontWeight: 750, overflowWrap: 'anywhere' }}>
                {camp.name || camp.id}
              </Typography>
              <Chip size="small" color={isEnabled ? 'success' : 'default'} label={camp.status || '—'} sx={{ height: 22 }} />
              {camp.channel_type && (
                <Chip size="small" variant="outlined" label={camp.channel_type} sx={{ height: 22 }} />
              )}
              {usesTotalBudget && (
                <Chip size="small" variant="outlined" color="primary" label="Kampanya Toplamı" sx={{ height: 22 }} />
              )}
            </Stack>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5, overflowWrap: 'break-word' }}>
              {budgetLabel} · Harcama: {formatMoney(camp.spend, campCurrency)} · İzlenme: {formatCount(camp.video_views)} · Tıklama: {formatCount(camp.clicks)} · CTR: {formatPercent(camp.ctr)}
            </Typography>
          </Box>
          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', flexShrink: 0 }}>
            <Box
              component="span"
              title={!hasBudgetResource ? 'Bütçe kaynağı henüz API tarafından döndürülmedi' : undefined}
              sx={{ display: 'inline-flex' }}
            >
              <Button
                size="small"
                variant="outlined"
                startIcon={<EditOutlinedIcon />}
                disabled={!hasBudgetResource}
                title={!hasBudgetResource ? 'Bütçe kaynağı henüz API tarafından döndürülmedi' : undefined}
                onClick={() => handleOpenGoogleBudgetDialog(camp)}
              >
                Bütçeyi Düzenle
              </Button>
            </Box>
            <Button
              size="small"
              variant="outlined"
              color={isEnabled ? 'warning' : 'success'}
              startIcon={isEnabled ? <PauseCircleOutlineIcon /> : <PlayCircleOutlineIcon />}
              onClick={() => handleToggleGoogleStatus(camp)}
            >
              {isEnabled ? 'Duraklat' : 'Başlat'}
            </Button>
          </Stack>
        </Stack>
      </Paper>
    )
  }

  return (
    <Stack spacing={2.5}>
      {/* Header Row */}
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1.25}
        sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'center' }, flexWrap: 'wrap' }}
      >
        <Box>
          <Typography variant="overline" color="primary" sx={{ fontWeight: 800 }}>
            Reklam Merkezi · Meta {graphVersion} &amp; Google Ads {googleAds?.api_version || 'v26'}
          </Typography>
          <Typography variant="h6">Kampanya, Bütçe &amp; Taslak Reklam Yönetimi</Typography>
        </Box>
        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
          {(subTab === 'all' || subTab === 'meta') && connected && (
            <Button
              size="small"
              variant="contained"
              startIcon={<AddIcon />}
              disabled={!adsets.length}
              onClick={handleOpenReelDialog}
            >
              Yayınlı Reel&apos;den Taslak Reklam (PAUSED)
            </Button>
          )}
          <Button
            size="small"
            variant="outlined"
            disabled={loading}
            startIcon={loading ? <CircularProgress size={16} color="inherit" /> : <RefreshIcon />}
            onClick={() => loadOverview(true)}
          >
            Yenile
          </Button>
        </Stack>
      </Stack>

      {/* Sub-tabs: Combined vs Meta Ads vs YouTube / Google Ads */}
      <Tabs
        value={subTab}
        onChange={(_, v) => setSubTab(v)}
        variant="scrollable"
        scrollButtons="auto"
        sx={{ borderBottom: 1, borderColor: 'divider' }}
      >
        <Tab
          value="all"
          icon={<LayersOutlinedIcon fontSize="small" />}
          iconPosition="start"
          label="Birleşik (Meta + Google)"
        />
        <Tab
          value="meta"
          icon={<CampaignIcon fontSize="small" />}
          iconPosition="start"
          label={`Meta Ads (${graphVersion})`}
        />
        <Tab
          value="google"
          icon={<SmartDisplayOutlinedIcon fontSize="small" />}
          iconPosition="start"
          label={`YouTube / Google Ads (${googleAds?.api_version || 'v26'})`}
        />
      </Tabs>

      {error && (
        <Alert severity="error" variant="outlined">
          {error}
        </Alert>
      )}

      {subTab === 'all' ? (
        <Stack spacing={2.5}>
          {loading && !data ? (
            <Paper variant="outlined" sx={{ p: 4, borderRadius: 3, textAlign: 'center' }}>
              <CircularProgress size={28} />
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
                Meta &amp; Google reklam verileri birleştiriliyor...
              </Typography>
            </Paper>
          ) : (
            <>
              {/* Platform Status Strip */}
              <Paper variant="outlined" sx={{ px: 2, py: 1.25, borderRadius: 2.5 }}>
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25} useFlexGap sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'center' }, flexWrap: 'wrap' }}>
                  <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                    <Chip
                      size="small"
                      color={connected ? 'success' : 'warning'}
                      label={`Meta Ads: ${connected ? 'Bağlı' : 'Bağlı Değil'}`}
                      sx={{ height: 24 }}
                    />
                    <Chip
                      size="small"
                      color={googleAds?.configured ? (googleAds?.ok === false ? 'warning' : 'success') : 'default'}
                      label={`Google Ads: ${!googleAds?.configured ? 'Yapılandırılmadı' : googleAds?.ok === false ? 'Etkinleştirme Bekliyor' : 'Bağlı'}`}
                      sx={{ height: 24 }}
                    />
                  </Stack>
                  <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
                    <Link
                      href={`https://adsmanager.facebook.com/adsmanager/manage/campaigns?act=${String(ids.ad_account_id).replace(/^act_/, '')}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      variant="caption"
                      sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.35 }}
                    >
                      Meta Ads Manager <OpenInNewIcon sx={{ fontSize: 13 }} />
                    </Link>
                    <Link
                      href="https://ads.google.com/aw/campaigns"
                      target="_blank"
                      rel="noopener noreferrer"
                      variant="caption"
                      sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.35 }}
                    >
                      Google Ads Paneli <OpenInNewIcon sx={{ fontSize: 13 }} />
                    </Link>
                  </Stack>
                </Stack>
              </Paper>

              {googleAds?.error && (
                <Alert severity="warning" variant="outlined">
                  {googleIsCustomerNotEnabled && (
                    <Typography variant="subtitle2" sx={{ fontWeight: 750, mb: 0.5 }}>
                      Google Ads Hesabı Henüz Etkin Değil (CUSTOMER_NOT_ENABLED)
                    </Typography>
                  )}
                  <Typography variant="body2" sx={{ overflowWrap: 'break-word' }}>
                    {googleAds.error}
                  </Typography>
                </Alert>
              )}

              {/* Combined KPI Strip */}
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: {
                    xs: 'repeat(2, minmax(0, 1fr))',
                    sm: 'repeat(3, minmax(0, 1fr))',
                    lg: 'repeat(6, minmax(0, 1fr))'
                  },
                  gap: 1.25
                }}
              >
                {combinedKpiCards.map((card) => (
                  <Paper
                    key={card.label}
                    variant="outlined"
                    sx={{ p: 1.5, borderRadius: 2.5, display: 'flex', flexDirection: 'column', gap: 0.35 }}
                  >
                    <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
                      <Typography variant="caption" color="text.secondary" noWrap sx={{ fontWeight: 700 }}>
                        {card.label}
                      </Typography>
                      {card.icon}
                    </Stack>
                    <Typography variant="h5" sx={{ lineHeight: 1.15 }}>
                      {card.value}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" noWrap sx={{ fontSize: '0.70rem' }}>
                      {card.sub}
                    </Typography>
                  </Paper>
                ))}
              </Box>

              {/* Combined 14-Day Trend Chart */}
              <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: 3 }}>
                <Typography variant="overline" color="primary" sx={{ fontWeight: 800 }}>
                  Birleşik Eğilim (14 Gün)
                </Typography>
                <Typography variant="h6" sx={{ mb: 1.5 }}>
                  Meta &amp; Google Tıklama &amp; Video İzlenme
                </Typography>
                {combinedDailySeries.length === 0 ? (
                  <Typography variant="body2" color="text.secondary">
                    Son 14 güne ait birleşik günlük veri henüz bulunamadı.
                  </Typography>
                ) : (
                  <Box sx={{ width: '100%', height: 260, minWidth: 0 }}>
                    {chartsReady !== false ? (
                      <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={260}>
                        <ComposedChart data={combinedDailySeries} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="var(--mui-palette-divider)" />
                          <XAxis dataKey="label" stroke="var(--mui-palette-text-secondary)" fontSize={12} />
                          <YAxis yAxisId="left" stroke="var(--mui-palette-text-secondary)" fontSize={12} />
                          <YAxis yAxisId="right" orientation="right" stroke="var(--mui-palette-text-secondary)" fontSize={12} />
                          <RechartsTooltip contentStyle={TOOLTIP_STYLE} />
                          <Legend wrapperStyle={{ fontSize: 12 }} />
                          <Bar yAxisId="left" dataKey="meta_clicks" name="Meta Tıklama" fill="#78ad52" radius={[4, 4, 0, 0]} />
                          <Bar yAxisId="left" dataKey="google_clicks" name="Google Tıklama" fill="#4f8ef7" radius={[4, 4, 0, 0]} />
                          <Line yAxisId="right" type="monotone" dataKey="meta_views" name="Meta İzlenme" stroke="#f3bc74" strokeWidth={2} dot={false} />
                          <Line yAxisId="right" type="monotone" dataKey="google_views" name="Google İzlenme" stroke="#d97d38" strokeWidth={2} dot={false} />
                        </ComposedChart>
                      </ResponsiveContainer>
                    ) : (
                      <Box sx={{ width: '100%', height: 260 }} />
                    )}
                  </Box>
                )}
              </Paper>

              {/* Unified Campaign Management List */}
              <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: 3 }}>
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'center' }, mb: 1.5 }}>
                  <Box>
                    <Typography variant="overline" color="primary" sx={{ fontWeight: 800 }}>
                      Canlı Kontrol
                    </Typography>
                    <Typography variant="h6">
                      Tüm Kampanyalar — Meta &amp; YouTube / Google ({campaigns.length + googleCampaigns.length})
                    </Typography>
                  </Box>
                  <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
                    <Button size="small" variant="text" onClick={() => setSubTab('meta')}>
                      Meta Detay ({adsets.length} set · {ads.length} reklam)
                    </Button>
                    <Button size="small" variant="text" onClick={() => setSubTab('google')}>
                      Google / YouTube Detay
                    </Button>
                  </Stack>
                </Stack>

                {campaigns.length === 0 && googleCampaigns.length === 0 ? (
                  <Typography variant="body2" color="text.secondary">
                    Henüz listelenebilir Meta veya Google Ads kampanyası yok.
                  </Typography>
                ) : (
                  <Stack spacing={1.25}>
                    {campaigns.map((camp) => {
                      const st = getStatusChipProps(camp.effective_status || camp.status)
                      const isActive = String(camp.status || '').toUpperCase() === 'ACTIVE'
                      return (
                        <Paper key={`meta-${camp.id}`} variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
                          <Stack
                            direction={{ xs: 'column', sm: 'row' }}
                            spacing={1}
                            sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'center' } }}
                          >
                            <Box sx={{ minWidth: 0 }}>
                              <Stack direction="row" spacing={0.75} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                                <Chip size="small" color="primary" variant="outlined" label="Meta" sx={{ height: 22 }} />
                                <Typography variant="subtitle2" sx={{ fontWeight: 750 }}>
                                  {camp.name || camp.id}
                                </Typography>
                                <Chip size="small" color={st.color} label={st.label} sx={{ height: 22 }} />
                              </Stack>
                              <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'ui-monospace, Consolas, monospace' }}>
                                ID: {camp.id}{camp.objective ? ` · ${camp.objective}` : ''}{camp.daily_budget_usd ? ` · $${Number(camp.daily_budget_usd).toFixed(2)}/gün` : ''}
                              </Typography>
                            </Box>
                            <Button
                              size="small"
                              variant="outlined"
                              color={isActive ? 'warning' : 'success'}
                              startIcon={isActive ? <PauseCircleOutlineIcon /> : <PlayCircleOutlineIcon />}
                              onClick={() => handleToggleStatus(camp, 'Kampanya')}
                            >
                              {isActive ? 'Duraklat' : 'Başlat'}
                            </Button>
                          </Stack>
                        </Paper>
                      )
                    })}
                    {googleCampaigns.map((camp) => renderGoogleCampaignCard(camp, true))}
                  </Stack>
                )}
              </Paper>

              {/* Quick Summary Row: Meta Ad Sets & YT Shorts Candidates */}
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' }, gap: 2 }}>
                <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: 3 }}>
                  <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 1.25 }}>
                    <Typography variant="h6">Meta Reklam Setleri ({adsets.length})</Typography>
                    <Button size="small" onClick={() => setSubTab('meta')}>Tümü</Button>
                  </Stack>
                  {adsets.length === 0 ? (
                    <Typography variant="body2" color="text.secondary">
                      Reklam seti bulunamadı.
                    </Typography>
                  ) : (
                    <Stack spacing={1}>
                      {adsets.slice(0, 4).map((as) => {
                        const dailyUsd = normalizeBudgetUsd(as)
                        return (
                          <Paper key={as.id} variant="outlined" sx={{ p: 1.25, borderRadius: 2 }}>
                            <Stack direction="row" spacing={1} sx={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
                              <Box sx={{ minWidth: 0 }}>
                                <Typography variant="subtitle2" noWrap sx={{ fontWeight: 700 }}>{as.name || as.id}</Typography>
                                <Typography variant="caption" color="text.secondary">
                                  {dailyUsd !== null ? `${formatUsd(dailyUsd)}/gün` : 'Kampanya Bütçeli (CBO)'} · {as.optimization_goal || '—'}
                                </Typography>
                              </Box>
                              <Button
                                size="small"
                                variant="outlined"
                                disabled={dailyUsd === null}
                                startIcon={<EditOutlinedIcon />}
                                onClick={() => handleOpenBudgetDialog(as)}
                              >
                                Bütçe
                              </Button>
                            </Stack>
                          </Paper>
                        )
                      })}
                    </Stack>
                  )}
                </Paper>

                <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: 3 }}>
                  <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 1.25 }}>
                    <Typography variant="h6">YouTube Shorts Adayları ({ytCandidatePosts.length})</Typography>
                    <Button size="small" onClick={() => setSubTab('google')}>Tümü</Button>
                  </Stack>
                  {ytCandidatePosts.length === 0 ? (
                    <Typography variant="body2" color="text.secondary">
                      Henüz yayında YouTube Shorts gönderisi bulunamadı.
                    </Typography>
                  ) : (
                    <Stack spacing={1}>
                      {ytCandidatePosts.slice(0, 4).map((item) => (
                        <Paper key={item.id} variant="outlined" sx={{ p: 1.25, borderRadius: 2 }}>
                          <Stack direction="row" spacing={1} sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
                            <Box sx={{ minWidth: 0 }}>
                              <Typography variant="subtitle2" noWrap sx={{ fontWeight: 700 }}>{item.title}</Typography>
                              <Typography variant="caption" color="text.secondary">
                                {formatCount(item.views)} izlenme · {formatCount(item.likes)} beğeni
                              </Typography>
                            </Box>
                            {isSafeHttps(item.url) && (
                              <Button
                                size="small"
                                variant="outlined"
                                component="a"
                                href={item.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                endIcon={<OpenInNewIcon fontSize="small" />}
                              >
                                Aç
                              </Button>
                            )}
                          </Stack>
                        </Paper>
                      ))}
                    </Stack>
                  )}
                </Paper>
              </Box>
            </>
          )}
        </Stack>
      ) : subTab === 'google' ? (
        <Stack spacing={2.5}>
          {loading && !data ? (
            <Paper variant="outlined" sx={{ p: 4, borderRadius: 3, textAlign: 'center' }}>
              <CircularProgress size={28} />
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
                YouTube / Google Ads durumu kontrol ediliyor...
              </Typography>
            </Paper>
          ) : googleAds?.configured ? (
            <>
              {googleAds?.error && (
                <Alert severity="warning" variant="outlined">
                  {googleIsCustomerNotEnabled && (
                    <Typography variant="subtitle2" sx={{ fontWeight: 750, mb: 0.5 }}>
                      Google Ads Hesabı Henüz Etkin Değil (CUSTOMER_NOT_ENABLED)
                    </Typography>
                  )}
                  <Typography variant="body2" sx={{ overflowWrap: 'break-word' }}>
                    {googleAds.error}
                  </Typography>
                </Alert>
              )}
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: {
                    xs: 'repeat(2, minmax(0, 1fr))',
                    sm: 'repeat(4, minmax(0, 1fr))'
                  },
                  gap: 1.25
                }}
              >
                <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2.5 }}>
                  <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
                    <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                      14g Toplam Harcama
                    </Typography>
                    <PaidOutlinedIcon fontSize="small" sx={{ color: 'primary.main' }} />
                  </Stack>
                  <Typography variant="h5" sx={{ mt: 0.5 }}>
                    {formatMoney(googleSummary?.total_spend, googleCurrency)}
                  </Typography>
                </Paper>
                <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2.5 }}>
                  <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
                    <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                      {googleUsesOnlyTotalBudget
                        ? 'Kalan Kampanya Bütçesi'
                        : googleUsesMixedBudget
                          ? 'Kalan Bütçe'
                          : 'Kalan Günlük Bütçe'}
                    </Typography>
                    <AccountBalanceWalletOutlinedIcon fontSize="small" sx={{ color: 'secondary.main' }} />
                  </Stack>
                  <Typography variant="h5" sx={{ mt: 0.5 }}>
                    {googleUsesOnlyTotalBudget
                      ? formatMoney(googleSummary?.remaining_total_budget, googleCurrency)
                      : formatMoney(googleSummary?.remaining_daily_budget, googleCurrency)}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', overflowWrap: 'break-word' }}>
                    {googleUsesOnlyTotalBudget
                      ? `Toplam: ${formatMoney(googleTotalBudgetTotal, googleCurrency)}`
                      : googleUsesMixedBudget
                        ? `Günlük: ${formatMoney(googleDailyBudgetTotal, googleCurrency)} · Toplam: ${formatMoney(googleTotalBudgetTotal, googleCurrency)}`
                        : `Günlük Limit: ${formatMoney(googleSummary?.daily_budget_total, googleCurrency)}`}
                  </Typography>
                </Paper>
                <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2.5 }}>
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                    Video İzlenme / Ort. CPV
                  </Typography>
                  <Typography variant="h5" sx={{ mt: 0.5 }}>
                    {formatCount(googleSummary?.total_video_views)}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    CPV: {formatMoney(googleSummary?.avg_cpv, googleCurrency, 4)}
                  </Typography>
                </Paper>
                <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2.5 }}>
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                    Tıklama / CTR
                  </Typography>
                  <Typography variant="h5" sx={{ mt: 0.5 }}>
                    {formatCount(googleSummary?.total_clicks)}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    CTR: {formatPercent(googleSummary?.avg_ctr)}
                  </Typography>
                </Paper>
              </Box>

              <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: 3 }}>
                <Typography variant="h6" sx={{ mb: 1.5 }}>
                  Google Ads 14 Günlük Performans
                </Typography>
                {googleDailySeries.length === 0 ? (
                  <Typography variant="body2" color="text.secondary">
                    Son 14 güne ait Google Ads günlük verisi yok.
                  </Typography>
                ) : (
                  <Box sx={{ width: '100%', height: 260, minWidth: 0 }}>
                    {chartsReady !== false ? (
                      <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={260}>
                        <ComposedChart data={googleDailySeries} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="var(--mui-palette-divider)" />
                          <XAxis dataKey="label" stroke="var(--mui-palette-text-secondary)" fontSize={12} />
                          <YAxis yAxisId="left" stroke="var(--mui-palette-text-secondary)" fontSize={12} />
                          <YAxis yAxisId="right" orientation="right" stroke="var(--mui-palette-text-secondary)" fontSize={12} />
                          <RechartsTooltip contentStyle={TOOLTIP_STYLE} />
                          <Legend wrapperStyle={{ fontSize: 12 }} />
                          <Area yAxisId="left" type="monotone" dataKey="spend" name="Harcama" fill="rgba(243, 188, 116, 0.25)" stroke="#f3bc74" strokeWidth={2} />
                          <Bar yAxisId="right" dataKey="clicks" name="Tıklama" fill="#78ad52" radius={[4, 4, 0, 0]} />
                          <Line yAxisId="right" type="monotone" dataKey="video_views" name="İzlenme" stroke="#d97d38" strokeWidth={2} dot={false} />
                        </ComposedChart>
                      </ResponsiveContainer>
                    ) : (
                      <Box sx={{ width: '100%', height: 260 }} />
                    )}
                  </Box>
                )}
              </Paper>

              <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: 3 }}>
                <Typography variant="h6" sx={{ mb: 1.5 }}>
                  Google / YouTube Kampanyaları ({googleCampaigns.length})
                </Typography>
                {googleCampaigns.length === 0 ? (
                  <Typography variant="body2" color="text.secondary">
                    Aktif veya duraklatılmış kampanya bulunamadı.
                  </Typography>
                ) : (
                  <Stack spacing={1.25}>
                    {googleCampaigns.map((camp) => renderGoogleCampaignCard(camp, false))}
                  </Stack>
                )}
              </Paper>
            </>
          ) : (
            <Stack spacing={2}>
              <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, borderRadius: 3 }}>
                <Stack spacing={1.75}>
                  <Stack direction="row" spacing={1} sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
                    <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                      <SmartDisplayOutlinedIcon color="warning" />
                      <Typography variant="h6">
                        YouTube / Google Ads Kurulumu ({googleAds?.api_version || 'v26'})
                      </Typography>
                    </Stack>
                    <Chip size="small" color="warning" label="Yapılandırılmadı" />
                  </Stack>
                  {googleAds?.error && (
                    <Alert severity="warning" variant="outlined">
                      {googleAds.error}
                    </Alert>
                  )}
                  <Typography variant="body2" color="text.secondary">
                    Aşağıdaki ortam değişkenlerini Netlify ortamına ekleyip Kanallar sekmesinden Google / YouTube hesabını yeniden bağlayarak YouTube &amp; Google Ads verilerini canlı izleyebilirsiniz (Eylül 2026 sonrası Developer Token gerekmez):
                  </Typography>
                  <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: 'wrap' }}>
                    {['GOOGLE_ADS_CUSTOMER_ID', 'GOOGLE_ADS_USE_YT_OAUTH=1', 'GOOGLE_ADS_ENABLE_SCOPE=1'].map((k) => (
                      <Chip
                        key={k}
                        size="small"
                        color="warning"
                        variant="outlined"
                        label={k}
                        sx={{ fontFamily: 'ui-monospace, Consolas, monospace' }}
                      />
                    ))}
                  </Stack>
                  {onOpenChannels && (
                    <Box>
                      <Button size="small" variant="outlined" onClick={onOpenChannels}>
                        Kanallar &amp; Araçlar Sekmesine Git
                      </Button>
                    </Box>
                  )}
                  <Stack component="ol" spacing={0.9} sx={{ pl: 2.5, m: 0 }}>
                    {googleSteps.map((step, idx) => (
                      <Typography key={idx} component="li" variant="body2" color="text.secondary">
                        {step}
                      </Typography>
                    ))}
                  </Stack>
                </Stack>
              </Paper>

              {/* Organic YouTube Shorts Promotion Candidates */}
              <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: 3 }}>
                <Typography variant="overline" color="primary" sx={{ fontWeight: 800 }}>
                  Organik Adaylar
                </Typography>
                <Typography variant="h6" sx={{ mb: 1.5 }}>
                  YouTube Shorts Tanıtım Adayları ({ytCandidatePosts.length})
                </Typography>
                {ytCandidatePosts.length === 0 ? (
                  <Typography variant="body2" color="text.secondary">
                    Henüz yayında YouTube Shorts gönderisi bulunamadı.
                  </Typography>
                ) : (
                  <Stack spacing={1}>
                    {ytCandidatePosts.map((item) => (
                      <Paper key={item.id} variant="outlined" sx={{ p: 1.25, borderRadius: 2 }}>
                        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'center' } }}>
                          <Box sx={{ minWidth: 0 }}>
                            <Typography variant="subtitle2" noWrap sx={{ fontWeight: 750 }}>
                              {item.title}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              {formatCount(item.views)} izlenme · {formatCount(item.likes)} beğeni · {formatCount(item.comments)} yorum
                            </Typography>
                          </Box>
                          {isSafeHttps(item.url) && (
                            <Button
                              size="small"
                              variant="outlined"
                              component="a"
                              href={item.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              endIcon={<OpenInNewIcon fontSize="small" />}
                            >
                              Shorts&apos;u Aç
                            </Button>
                          )}
                        </Stack>
                      </Paper>
                    ))}
                  </Stack>
                )}
              </Paper>
            </Stack>
          )}
        </Stack>
      ) : loading && !data ? (
        <Paper variant="outlined" sx={{ p: 4, borderRadius: 3, textAlign: 'center' }}>
          <CircularProgress size={28} />
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
            Meta Ads bağlantısı kontrol ediliyor...
          </Typography>
        </Paper>
      ) : !connected ? (
        /* Setup / Disconnected Card */
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, borderRadius: 3 }}>
          <Stack spacing={2}>
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              spacing={1}
              sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'center' } }}
            >
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <CampaignIcon color="warning" />
                <Typography variant="h6">Meta Ads Kurulumu Gerekli</Typography>
              </Stack>
              <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                {data?.token_source && (
                  <Chip
                    size="small"
                    variant="outlined"
                    label={`Kaynak: ${formatTokenSourceLabel(data.token_source)}`}
                  />
                )}
                <Chip size="small" color="warning" label="Bağlı Değil" />
              </Stack>
            </Stack>

            {(data?.message || data?.reason || data?.error) && (
              <Alert severity="warning" variant="outlined">
                {data.message || data.reason || data.error}
              </Alert>
            )}

            <Box>
              <Typography variant="overline" color="text.secondary" sx={{ fontWeight: 750 }}>
                Eksik İzinler
              </Typography>
              <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: 'wrap', mt: 0.75 }}>
                {missingPerms.map((perm) => (
                  <Chip
                    key={perm}
                    size="small"
                    color="warning"
                    variant="outlined"
                    label={perm}
                    sx={{ fontFamily: 'ui-monospace, Consolas, monospace' }}
                  />
                ))}
              </Stack>
            </Box>

            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(4, minmax(0, 1fr))' },
                gap: 1.25
              }}
            >
              {[
                { label: 'Portfolio', value: ids.portfolio_id },
                { label: 'Reklam Hesabı', value: ids.ad_account_id },
                { label: 'Sayfa', value: ids.page_id },
                { label: 'Instagram', value: ids.ig_handle }
              ].map((item) => (
                <Paper key={item.label} variant="outlined" sx={{ p: 1.25, borderRadius: 2 }}>
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, display: 'block' }}>
                    {item.label}
                  </Typography>
                  <Typography
                    variant="body2"
                    sx={{ fontFamily: 'ui-monospace, Consolas, monospace', fontWeight: 700, mt: 0.25 }}
                  >
                    {item.value}
                  </Typography>
                </Paper>
              ))}
            </Box>

            <Divider />

            <Box>
              <Typography variant="subtitle2" sx={{ fontWeight: 750, mb: 1 }}>
                Business Portfolio Sistem Kullanıcısı Kurulum Adımları
              </Typography>
              <Stack component="ol" spacing={0.9} sx={{ pl: 2.5, m: 0 }}>
                {setupSteps.map((step, idx) => (
                  <Typography key={idx} component="li" variant="body2" color="text.secondary">
                    {step}
                  </Typography>
                ))}
              </Stack>
            </Box>

            <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', pt: 0.5 }}>
              {onOpenChannels && (
                <Button
                  variant="contained"
                  startIcon={<HubOutlinedIcon />}
                  onClick={onOpenChannels}
                >
                  Kanallar &amp; OAuth&apos;a Git
                </Button>
              )}
              <Button variant="outlined" startIcon={<RefreshIcon />} onClick={() => loadOverview(true)}>
                Yeniden Kontrol Et
              </Button>
            </Stack>
          </Stack>
        </Paper>
      ) : (
        /* Connected Live Dashboard */
        <Stack spacing={2.5}>
          {data?.account && (
            <Paper variant="outlined" sx={{ px: 2, py: 1.25, borderRadius: 2.5 }}>
              <Stack direction="row" spacing={1.5} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 750 }}>
                  {data.account.name || data.account.id}
                </Typography>
                <Chip
                  size="small"
                  color={Number(data.account.account_status) === 1 ? 'success' : 'warning'}
                  label={Number(data.account.account_status) === 1 ? 'Hesap Aktif' : `Durum: ${data.account.account_status ?? '—'}`}
                  sx={{ height: 22 }}
                />
                {data?.token_source && (
                  <Chip
                    size="small"
                    variant="outlined"
                    color="info"
                    label={formatTokenSourceLabel(data.token_source)}
                    sx={{ height: 22 }}
                  />
                )}
                <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'ui-monospace, Consolas, monospace' }}>
                  {data.account.id} · {data.account.currency || 'USD'}
                </Typography>
                {topAmountSpent !== null && (
                  <Typography variant="caption" color="text.secondary">
                    Toplam Harcama: <strong>{formatUsd(topAmountSpent)}</strong>
                  </Typography>
                )}
                {topBalance !== null && (
                  <Typography variant="caption" color="text.secondary">
                    Kalan Bakiye: <strong>{formatUsd(topBalance)}</strong>
                  </Typography>
                )}
                {data.account.spend_cap_usd !== undefined && data.account.spend_cap_usd !== null && Number(data.account.spend_cap_usd) > 0 && (
                  <Typography variant="caption" color="text.secondary">
                    Limit: <strong>{formatUsd(data.account.spend_cap_usd)}</strong>
                  </Typography>
                )}
              </Stack>
            </Paper>
          )}

          {/* Meta Ads 14-Day Recharts Trend */}
          <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: 3 }}>
            <Typography variant="overline" color="primary" sx={{ fontWeight: 800 }}>
              14 Günlük Eğilim ({graphVersion})
            </Typography>
            <Typography variant="h6" sx={{ mb: 1.5 }}>
              Günlük Harcama, Tıklama &amp; Video İzlenme
            </Typography>
            {metaDailySeries.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                Son 14 güne ait günlük Meta Ads verisi henüz yok.
              </Typography>
            ) : (
              <Box sx={{ width: '100%', height: 260, minWidth: 0 }}>
                {chartsReady !== false ? (
                  <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={260}>
                    <ComposedChart data={metaDailySeries} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--mui-palette-divider)" />
                      <XAxis dataKey="label" stroke="var(--mui-palette-text-secondary)" fontSize={12} />
                      <YAxis yAxisId="left" stroke="var(--mui-palette-text-secondary)" fontSize={12} tickFormatter={(v) => `$${v}`} />
                      <YAxis yAxisId="right" orientation="right" stroke="var(--mui-palette-text-secondary)" fontSize={12} />
                      <RechartsTooltip contentStyle={TOOLTIP_STYLE} />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                      <Area yAxisId="left" type="monotone" dataKey="spend" name="Harcama ($)" fill="rgba(243, 188, 116, 0.25)" stroke="#f3bc74" strokeWidth={2} />
                      <Bar yAxisId="right" dataKey="clicks" name="Bağlantı Tıklaması" fill="#78ad52" radius={[4, 4, 0, 0]} />
                      <Line yAxisId="right" type="monotone" dataKey="video_views" name="Video İzlenme" stroke="#d97d38" strokeWidth={2} dot={false} />
                    </ComposedChart>
                  </ResponsiveContainer>
                ) : (
                  <Box sx={{ width: '100%', height: 260 }} />
                )}
              </Box>
            )}
          </Paper>

          {Array.isArray(data?.warnings) && data.warnings.length > 0 && (
            <Alert severity="warning" variant="outlined">
              {data.warnings.join(' | ')}
            </Alert>
          )}

          {/* KPI Strip */}
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: {
                xs: 'repeat(2, minmax(0, 1fr))',
                sm: 'repeat(3, minmax(0, 1fr))',
                lg: 'repeat(6, minmax(0, 1fr))'
              },
              gap: 1.25
            }}
          >
            {kpiCards.map((card) => (
              <Paper
                key={card.label}
                variant="outlined"
                sx={{ p: 1.5, borderRadius: 2.5, display: 'flex', flexDirection: 'column', gap: 0.35 }}
              >
                <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
                  <Typography variant="caption" color="text.secondary" noWrap sx={{ fontWeight: 700 }}>
                    {card.label}
                  </Typography>
                  {card.icon}
                </Stack>
                <Typography
                  variant={card.compact ? 'body2' : 'h5'}
                  sx={{ fontWeight: card.compact ? 800 : undefined, lineHeight: 1.15 }}
                >
                  {card.value}
                </Typography>
                <Typography variant="caption" color="text.secondary" noWrap sx={{ fontSize: '0.70rem' }}>
                  {card.sub}
                </Typography>
              </Paper>
            ))}
          </Box>

          {/* Campaigns & Ad Sets */}
          <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: 3 }}>
            <Typography variant="overline" color="primary" sx={{ fontWeight: 800 }}>
              Yapı
            </Typography>
            <Typography variant="h6" sx={{ mb: 1.5 }}>
              Kampanyalar &amp; Reklam Setleri
            </Typography>

            {campaigns.length === 0 && adsets.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                Hesapta kampanya veya reklam seti bulunamadı.
              </Typography>
            ) : (
              <Stack spacing={1.5}>
                {campaigns.map((camp) => {
                  const st = getStatusChipProps(camp.effective_status || camp.status)
                  const isActive = String(camp.status || '').toUpperCase() === 'ACTIVE'
                  return (
                    <Paper key={camp.id} variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
                      <Stack
                        direction={{ xs: 'column', sm: 'row' }}
                        spacing={1}
                        sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'center' } }}
                      >
                        <Box sx={{ minWidth: 0 }}>
                          <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                            <Typography variant="subtitle2" sx={{ fontWeight: 750 }}>
                              {camp.name || camp.id}
                            </Typography>
                            <Chip size="small" color={st.color} label={st.label} sx={{ height: 22 }} />
                          </Stack>
                          <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'ui-monospace, Consolas, monospace' }}>
                            ID: {camp.id}{camp.objective ? ` · ${camp.objective}` : ''}
                          </Typography>
                        </Box>
                        <Button
                          size="small"
                          variant="outlined"
                          color={isActive ? 'warning' : 'success'}
                          startIcon={isActive ? <PauseCircleOutlineIcon /> : <PlayCircleOutlineIcon />}
                          onClick={() => handleToggleStatus(camp, 'Kampanya')}
                        >
                          {isActive ? 'Duraklat' : 'Başlat'}
                        </Button>
                      </Stack>
                    </Paper>
                  )
                })}

                <Divider />

                {adsets.map((adset) => {
                  const st = getStatusChipProps(adset.effective_status || adset.status)
                  const learn = getLearningChipProps(adset)
                  const dailyUsd = normalizeBudgetUsd(adset)
                  const isActive = String(adset.status || '').toUpperCase() === 'ACTIVE'
                  return (
                    <Paper key={adset.id} variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
                      <Stack
                        direction={{ xs: 'column', md: 'row' }}
                        spacing={1.25}
                        sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', md: 'center' } }}
                      >
                        <Box sx={{ minWidth: 0 }}>
                          <Stack direction="row" spacing={0.75} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                            <Typography variant="subtitle2" sx={{ fontWeight: 750 }}>
                              {adset.name || adset.id}
                            </Typography>
                            <Chip size="small" color={st.color} label={st.label} sx={{ height: 22 }} />
                            {learn && (
                              <Chip size="small" variant="outlined" color={learn.color} label={learn.label} sx={{ height: 22 }} />
                            )}
                            <Chip
                              size="small"
                              variant="outlined"
                              color={dailyUsd !== null ? 'primary' : 'default'}
                              label={dailyUsd !== null ? `${formatUsd(dailyUsd)}/gün` : 'Kampanya Bütçeli (CBO)'}
                              sx={{ height: 22 }}
                            />
                          </Stack>
                          <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'ui-monospace, Consolas, monospace' }}>
                            ID: {adset.id}{adset.campaign_id ? ` · Kampanya: ${adset.campaign_id}` : ''}
                          </Typography>
                        </Box>
                        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
                          <Box
                            component="span"
                            title={dailyUsd === null ? 'Bu reklam setinin bütçesi kampanya seviyesinde (CBO) yönetilir' : undefined}
                            sx={{ display: 'inline-flex' }}
                          >
                            <Button
                              size="small"
                              variant="outlined"
                              startIcon={<EditOutlinedIcon />}
                              disabled={dailyUsd === null}
                              title={dailyUsd === null ? 'Bu reklam setinin bütçesi kampanya seviyesinde (CBO) yönetilir' : undefined}
                              onClick={() => handleOpenBudgetDialog(adset)}
                            >
                              Bütçeyi Düzenle
                            </Button>
                          </Box>
                          <Button
                            size="small"
                            variant="outlined"
                            color={isActive ? 'warning' : 'success'}
                            startIcon={isActive ? <PauseCircleOutlineIcon /> : <PlayCircleOutlineIcon />}
                            onClick={() => handleToggleStatus(adset, 'Reklam Seti')}
                          >
                            {isActive ? 'Duraklat' : 'Başlat'}
                          </Button>
                        </Stack>
                      </Stack>
                    </Paper>
                  )
                })}
              </Stack>
            )}
          </Paper>

          {/* Ads List */}
          <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: 3 }}>
            <Typography variant="overline" color="primary" sx={{ fontWeight: 800 }}>
              Kreatifler
            </Typography>
            <Typography variant="h6" sx={{ mb: 1.5 }}>
              Reklamlar ({ads.length})
            </Typography>

            {ads.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                Henüz reklam bulunamadı. Yukarıdan yayınlı bir Reel&apos;den taslak reklam (PAUSED) oluşturabilirsiniz.
              </Typography>
            ) : (
              <Stack spacing={1.25}>
                {ads.map((ad) => {
                  const st = getStatusChipProps(ad.effective_status || ad.status)
                  const isActive = String(ad.status || '').toUpperCase() === 'ACTIVE'
                  const creativeUrl = ad.creative?.instagram_permalink_url || ad.creative_url || ad.preview_shareable_link || ''
                  const adIns = adInsightsById.get(String(ad.id))
                  const hasIssues = Array.isArray(ad.issues_info) && ad.issues_info.length > 0
                  return (
                    <Paper key={ad.id} variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
                      <Stack
                        direction={{ xs: 'column', sm: 'row' }}
                        spacing={1}
                        sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'center' } }}
                      >
                        <Box sx={{ minWidth: 0 }}>
                          <Stack direction="row" spacing={0.75} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                            <Typography variant="subtitle2" sx={{ fontWeight: 750 }}>
                              {ad.name || ad.id}
                            </Typography>
                            <Chip size="small" color={st.color} label={st.label} sx={{ height: 22 }} />
                            {hasIssues && (
                              <Chip size="small" color="error" variant="outlined" label="Sorun Var" sx={{ height: 22 }} />
                            )}
                          </Stack>
                          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center', mt: 0.25 }}>
                            <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'ui-monospace, Consolas, monospace' }}>
                              Reklam ID: {ad.id}
                            </Typography>
                            {ad.creative?.id && (
                              <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'ui-monospace, Consolas, monospace' }}>
                                · Kreatif: {ad.creative.id}
                              </Typography>
                            )}
                            {isSafeHttps(creativeUrl) && (
                              <Link
                                href={creativeUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                variant="caption"
                                sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.25 }}
                              >
                                Kreatifi Aç <OpenInNewIcon sx={{ fontSize: 12 }} />
                              </Link>
                            )}
                          </Stack>
                          {adIns && (
                            <Stack direction="row" spacing={1.25} useFlexGap sx={{ flexWrap: 'wrap', mt: 0.5 }}>
                              <Typography variant="caption" color="text.secondary">
                                7g Harcama: <strong>{formatUsd(adIns.spend)}</strong>
                              </Typography>
                              <Typography variant="caption" color="text.secondary">
                                Gösterim: <strong>{formatCount(adIns.impressions)}</strong>
                              </Typography>
                              <Typography variant="caption" color="text.secondary">
                                Tıklama: <strong>{formatCount(adIns.inline_link_clicks ?? adIns.clicks)}</strong>
                              </Typography>
                              <Typography variant="caption" color="text.secondary">
                                CTR: <strong>{formatPercent(adIns.ctr)}</strong>
                              </Typography>
                            </Stack>
                          )}
                          {hasIssues && (
                            <Typography variant="caption" color="error.main" sx={{ display: 'block', mt: 0.35 }}>
                              {ad.issues_info.map((i) => i?.error_summary || i?.error_message).filter(Boolean).join(' · ')}
                            </Typography>
                          )}
                        </Box>
                        <Button
                          size="small"
                          variant="outlined"
                          color={isActive ? 'warning' : 'success'}
                          startIcon={isActive ? <PauseCircleOutlineIcon /> : <PlayCircleOutlineIcon />}
                          onClick={() => handleToggleStatus(ad, 'Reklam')}
                        >
                          {isActive ? 'Duraklat' : 'Başlat'}
                        </Button>
                      </Stack>
                    </Paper>
                  )
                })}
              </Stack>
            )}
          </Paper>
        </Stack>
      )}

      {/* Edit Google Ads Budget Confirmation Dialog */}
      <Dialog
        open={Boolean(googleBudgetTarget)}
        onClose={() => !googleBudgetBusy && setGoogleBudgetTarget(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>
          {googleBudgetTarget?.budgetType === 'total'
            ? 'Google Ads Toplam Bütçeyi Düzenle'
            : 'Google Ads Günlük Bütçeyi Düzenle'}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={1.5} sx={{ pt: 0.5 }}>
            {googleBudgetError && (
              <Alert severity="error" variant="outlined">
                {googleBudgetError}
              </Alert>
            )}
            <Typography variant="body2" color="text.secondary">
              {googleBudgetTarget?.name || googleBudgetTarget?.id}
              {googleBudgetTarget?.currentAmount > 0
                ? ` · Mevcut: ${formatMoney(googleBudgetTarget.currentAmount, googleBudgetCurrency)}`
                : ''}
            </Typography>
            <TextField
              size="small"
              type="number"
              label={
                googleBudgetTarget?.budgetType === 'total'
                  ? `Yeni Toplam Kampanya Bütçesi (${googleBudgetCurrency})`
                  : `Yeni Günlük Bütçe (${googleBudgetCurrency})`
              }
              value={googleBudgetInput}
              onChange={(e) => {
                setGoogleBudgetInput(e.target.value)
                setGoogleBudgetConfirmed(false)
              }}
              error={googleBudgetInput !== '' && !googleBudgetValid}
              helperText={`İzin verilen aralık: 1 – 5000 ${googleBudgetCurrency}`}
              slotProps={{ htmlInput: { min: 1, max: 5000, step: 10 } }}
              fullWidth
            />
            <FormControlLabel
              control={
                <Checkbox
                  checked={googleBudgetConfirmed}
                  onChange={(e) => setGoogleBudgetConfirmed(e.target.checked)}
                />
              }
              label={`Bütçeyi ${googleBudgetValid ? formatMoney(parsedGoogleBudget, googleBudgetCurrency) : '—'} olarak güncellemeyi onaylıyorum.`}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button disabled={googleBudgetBusy} onClick={() => setGoogleBudgetTarget(null)}>
            Vazgeç
          </Button>
          <Button
            variant="contained"
            disabled={googleBudgetBusy || !googleBudgetValid || !googleBudgetConfirmed}
            startIcon={googleBudgetBusy ? <CircularProgress size={16} color="inherit" /> : undefined}
            onClick={handleSaveGoogleBudget}
          >
            Bütçeyi Kaydet
          </Button>
        </DialogActions>
      </Dialog>

      {/* Edit Budget Confirmation Dialog */}
      <Dialog
        open={Boolean(budgetTarget)}
        onClose={() => !budgetBusy && setBudgetTarget(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Günlük Bütçeyi Düzenle</DialogTitle>
        <DialogContent>
          <Stack spacing={1.5} sx={{ pt: 0.5 }}>
            {budgetError && (
              <Alert severity="error" variant="outlined">
                {budgetError}
              </Alert>
            )}
            <Typography variant="body2" color="text.secondary">
              {budgetTarget?.name || budgetTarget?.id}
              {currentBudget !== null ? ` · Mevcut: ${formatUsd(currentBudget)}/gün` : ''}
            </Typography>
            <TextField
              size="small"
              type="number"
              label="Yeni Günlük Bütçe (USD)"
              value={budgetInput}
              onChange={(e) => {
                setBudgetInput(e.target.value)
                setBudgetConfirmed(false)
              }}
              error={budgetInput !== '' && !budgetValid}
              helperText="İzin verilen aralık: $1.00 – $50.00 / gün"
              slotProps={{ htmlInput: { min: 1, max: 50, step: 0.5 } }}
              fullWidth
            />
            {isLargeIncrease && (
              <Alert severity="warning" variant="outlined">
                Bütçe artışı %{Math.round(budgetIncreasePct)} — tek adımda %25 üzeri artış Meta&apos;nın öğrenme fazını sıfırlayabilir.
              </Alert>
            )}
            <FormControlLabel
              control={
                <Checkbox
                  checked={budgetConfirmed}
                  onChange={(e) => setBudgetConfirmed(e.target.checked)}
                />
              }
              label={`Günlük bütçeyi ${budgetValid ? formatUsd(parsedBudget) : '—'} olarak güncellemeyi onaylıyorum.`}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button disabled={budgetBusy} onClick={() => setBudgetTarget(null)}>
            Vazgeç
          </Button>
          <Button
            variant="contained"
            color={isLargeIncrease ? 'warning' : 'primary'}
            disabled={budgetBusy || !budgetValid || !budgetConfirmed}
            startIcon={budgetBusy ? <CircularProgress size={16} color="inherit" /> : undefined}
            onClick={handleSaveBudget}
          >
            Bütçeyi Kaydet
          </Button>
        </DialogActions>
      </Dialog>

      {/* Create Paused Reel Ad Dialog */}
      <Dialog
        open={reelDialogOpen}
        onClose={() => !createBusy && setReelDialogOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>Yayınlı Reel&apos;den Taslak Reklam (PAUSED)</DialogTitle>
        <DialogContent>
          <Stack spacing={1.75} sx={{ pt: 0.5 }}>
            <Alert severity="info" variant="outlined">
              Güvenlik gereği oluşturulan reklam daima <strong>PAUSED</strong> (duraklatılmış taslak) olarak açılır; siz başlatana kadar harcama yapmaz.
            </Alert>
            {createError && (
              <Alert severity="error" variant="outlined">
                {createError}
              </Alert>
            )}
            <FormControl size="small" fullWidth>
              <InputLabel>Yayınlı Instagram Reel</InputLabel>
              <Select
                label="Yayınlı Instagram Reel"
                value={selectedPostId}
                onChange={(e) => handleSelectReelPost(e.target.value)}
              >
                {igPublishedPosts.length === 0 ? (
                  <MenuItem value="" disabled>
                    Yayınlı Instagram Reel bulunamadı
                  </MenuItem>
                ) : (
                  igPublishedPosts.map((p) => (
                    <MenuItem key={p.id} value={p.id}>
                      {p.title || p.slug || p.id}
                    </MenuItem>
                  ))
                )}
              </Select>
            </FormControl>
            <FormControl size="small" fullWidth>
              <InputLabel>Hedef Reklam Seti</InputLabel>
              <Select
                label="Hedef Reklam Seti"
                value={selectedAdsetId}
                onChange={(e) => {
                  setSelectedAdsetId(e.target.value)
                  setCreateError('')
                }}
              >
                {adsets.map((as) => {
                  const b = normalizeBudgetUsd(as)
                  const tag = isTrafficReelAdset(as) ? 'Trafik/Reels' : 'Profil Ziyareti / Boost'
                  const meta = b !== null ? `${formatUsd(b)}/gün · ${tag}` : tag
                  return (
                    <MenuItem key={as.id} value={as.id}>
                      {as.name || as.id} ({meta})
                    </MenuItem>
                  )
                })}
              </Select>
            </FormControl>
            {selectedAdset && !isTrafficReelAdset(selectedAdset) && (
              <Alert severity="warning" variant="outlined">
                Bu reklam seti (<strong>VISIT_INSTAGRAM_PROFILE</strong> / yalnızca Hikâye boost) web sitesi bağlantılı Reel reklamlarını reddeder. Bunun yerine <strong>TR_18-45_Broad_IG_Reels_Oyun</strong> reklam setini seçin.
              </Alert>
            )}
            <TextField
              size="small"
              fullWidth
              label="Instagram Media ID"
              placeholder="Örn: 1805..."
              helperText="Yayınlı Reel seçildiğinde otomatik dolar; boşsa elle girin."
              value={igMediaIdInput}
              onChange={(e) => setIgMediaIdInput(e.target.value)}
              slotProps={{
                input: {
                  sx: { fontFamily: 'ui-monospace, Consolas, monospace', fontSize: '0.82rem' }
                }
              }}
            />
            <TextField
              size="small"
              fullWidth
              label="Reklam Adı"
              value={adName}
              onChange={(e) => setAdName(e.target.value)}
              slotProps={{ htmlInput: { maxLength: 120 } }}
            />
            <TextField
              size="small"
              fullWidth
              label="Hedef UTM URL (https://)"
              value={utmUrl}
              onChange={(e) => setUtmUrl(e.target.value)}
              slotProps={{
                input: {
                  sx: { fontFamily: 'ui-monospace, Consolas, monospace', fontSize: '0.82rem' }
                }
              }}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button disabled={createBusy} onClick={() => setReelDialogOpen(false)}>
            Vazgeç
          </Button>
          <Button
            variant="contained"
            disabled={
              createBusy ||
              !selectedAdsetId ||
              !adName.trim() ||
              !igMediaIdInput.trim() ||
              (utmUrl.trim() !== '' && !isSafeHttps(utmUrl))
            }
            startIcon={createBusy ? <CircularProgress size={16} color="inherit" /> : <AddIcon />}
            onClick={handleCreatePausedReel}
          >
            PAUSED Taslak Oluştur
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  )
}

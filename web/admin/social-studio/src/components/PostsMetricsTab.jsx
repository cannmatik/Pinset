import { useMemo, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Divider,
  IconButton,
  InputAdornment,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Paper,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography
} from '@mui/material'
import { DataGrid } from '@mui/x-data-grid'
import AddIcon from '@mui/icons-material/Add'
import SyncIcon from '@mui/icons-material/Sync'
import SearchIcon from '@mui/icons-material/Search'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import SendRoundedIcon from '@mui/icons-material/SendRounded'
import MoreVertIcon from '@mui/icons-material/MoreVert'
import ContentCopyIcon from '@mui/icons-material/ContentCopy'
import LinkIcon from '@mui/icons-material/Link'
import MenuBookOutlinedIcon from '@mui/icons-material/MenuBookOutlined'
import WebhookIcon from '@mui/icons-material/Webhook'
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined'
import OpenInNewIcon from '@mui/icons-material/OpenInNew'
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined'
import ThumbUpOutlinedIcon from '@mui/icons-material/ThumbUpOutlined'
import ChatBubbleOutlineIcon from '@mui/icons-material/ChatBubbleOutlined'
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutlined'
import ScheduleIcon from '@mui/icons-material/Schedule'
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutlined'
import ArticleOutlinedIcon from '@mui/icons-material/ArticleOutlined'
import InstagramIcon from '@mui/icons-material/Instagram'
import SmartDisplayOutlinedIcon from '@mui/icons-material/SmartDisplayOutlined'
import HubOutlinedIcon from '@mui/icons-material/HubOutlined'
import ScheduleSendIcon from '@mui/icons-material/ScheduleSend'
import TableRowsOutlinedIcon from '@mui/icons-material/TableRowsOutlined'
import CalendarMonthOutlinedIcon from '@mui/icons-material/CalendarMonthOutlined'
import VideocamOutlinedIcon from '@mui/icons-material/VideocamOutlined'
import ImageOutlinedIcon from '@mui/icons-material/ImageOutlined'
import DeleteForeverOutlinedIcon from '@mui/icons-material/DeleteForeverOutlined'
import AutorenewIcon from '@mui/icons-material/Autorenew'
import ReplayIcon from '@mui/icons-material/Replay'
import {
  IG_TARGET_SUBLABELS,
  PRIMARY_VIDEO_PLATFORMS,
  PLATFORM_SHORT_LABELS,
  PLATFORM_TO_PROFILE,
  computeUtm,
  copyToClipboard,
  detectMediaType,
  formatCompactNumber,
  formatCopyBundle,
  formatTrtDateKey,
  formatTrtDateTime,
  formatTrtDayLabel,
  formatTrtTime,
  getFailedTargets,
  getPlatformMetrics,
  getPlatformPublishInfo,
  getPostPublishBucket,
  getPostStatusSummary,
  getPostTargets,
  getPostTotals,
  getPrimaryIgTarget,
  getTodayTrtDateKey,
  hasCustomCaptions,
  hasProcessingInstagram,
  isSafeHttps
} from '../constants'

const FILTER_OPTIONS = [
  { key: 'all', label: 'Tümü' },
  { key: 'published', label: 'Paylaşılanlar' },
  { key: 'unpublished', label: 'Paylaşılmayanlar' },
  { key: 'partial', label: 'Kısmen Paylaşılanlar' },
  { key: 'draft_shoot', label: 'Taslak / Çekilecek' }
]

const TR_LOCALE_TEXT = {
  noRowsLabel: 'Bu filtreye uygun gönderi bulunamadı.',
  columnMenuSortAsc: 'Artan sırala',
  columnMenuSortDesc: 'Azalan sırala',
  columnMenuUnsort: 'Sıralamayı kaldır',
  columnMenuFilter: 'Filtrele',
  columnMenuHideColumn: 'Sütunu gizle',
  columnMenuManageColumns: 'Sütunları yönet',
  footerRowSelected: (count) => `${count} satır seçildi`,
  MuiTablePagination: {
    labelRowsPerPage: 'Sayfa başına:',
    labelDisplayedRows: ({ from, to, count }) => `${from}–${to} / ${count !== -1 ? count : `${to}+`}`
  }
}

function getRawViews(post, platformKey) {
  const m = post?.publish_results?.[platformKey]?.metrics
  if (!m || typeof m !== 'object') return null
  if (m.views === null || m.views === undefined || m.views === '') return null
  const n = Number(m.views)
  return Number.isFinite(n) ? n : null
}

function sumIgViews(post) {
  const reelsRaw = getRawViews(post, 'instagram_reels')
  const storyRaw = getRawViews(post, 'instagram_story')
  if (reelsRaw === null && storyRaw === null) return null
  return Number(reelsRaw || 0) + Number(storyRaw || 0)
}

function getPostScheduleSortInfo(post) {
  const schedIso = post?.platform_overrides?.scheduled_at || ''
  if (schedIso && Number.isFinite(Date.parse(schedIso))) {
    return {
      iso: schedIso,
      ms: Date.parse(schedIso),
      dateKey: formatTrtDateKey(schedIso),
      timeLabel: formatTrtTime(schedIso),
      kind: 'scheduled'
    }
  }
  const pubDates = Object.values(post?.publish_results || {})
    .map((r) => r?.published_at)
    .filter((v) => v && Number.isFinite(Date.parse(v)))
    .sort()
  if (pubDates.length) {
    const first = pubDates[0]
    return {
      iso: first,
      ms: Date.parse(first),
      dateKey: formatTrtDateKey(first),
      timeLabel: formatTrtTime(first),
      kind: 'published'
    }
  }
  if (post?.scheduled_date && /^\d{4}-\d{2}-\d{2}$/.test(post.scheduled_date)) {
    const ms = Date.parse(`${post.scheduled_date}T12:00:00+03:00`)
    return {
      iso: '',
      ms: Number.isFinite(ms) ? ms : Number.MAX_SAFE_INTEGER,
      dateKey: post.scheduled_date,
      timeLabel: 'Saat yok',
      kind: 'date_only'
    }
  }
  return {
    iso: '',
    ms: Number.MAX_SAFE_INTEGER,
    dateKey: 'undated',
    timeLabel: 'Tarihsiz',
    kind: 'undated'
  }
}

function PlatformStatusChip({ post, platformKey, prefix = '' }) {
  const info = getPlatformPublishInfo(post, platformKey)
  if (info.state === 'none') return null

  let color = 'default'
  let icon = undefined
  if (info.state === 'published') {
    color = 'success'
    icon = <CheckCircleOutlineIcon />
  } else if (info.state === 'uploading') {
    color = 'info'
    icon = <CircularProgress size={11} color="inherit" />
  } else if (info.state === 'preparing') {
    color = 'warning'
    icon = <CircularProgress size={11} color="inherit" />
  } else if (info.state === 'ready' || info.state === 'scheduled' || info.state === 'draft_box') {
    color = 'primary'
    icon = <ScheduleIcon />
  } else if (info.state === 'error') {
    color = 'error'
    icon = <ErrorOutlineIcon />
  } else {
    icon = <ArticleOutlinedIcon />
  }

  const label = prefix ? `${prefix}: ${info.label}` : info.label
  const chip = (
    <Chip
      size="small"
      variant={info.state === 'draft' ? 'outlined' : 'filled'}
      color={color}
      icon={icon}
      label={label}
      component={info.state === 'published' && isSafeHttps(info.entry?.url) ? 'a' : 'div'}
      href={info.state === 'published' && isSafeHttps(info.entry?.url) ? info.entry.url : undefined}
      target={info.state === 'published' && isSafeHttps(info.entry?.url) ? '_blank' : undefined}
      rel={info.state === 'published' && isSafeHttps(info.entry?.url) ? 'noopener noreferrer' : undefined}
      clickable={info.state === 'published' && isSafeHttps(info.entry?.url)}
      onClick={info.state === 'published' && isSafeHttps(info.entry?.url) ? (e) => e.stopPropagation() : undefined}
      sx={{ height: 22, '& .MuiChip-label': { px: 0.65, fontSize: '0.70rem' }, '& .MuiChip-icon': { fontSize: 13, ml: 0.5 } }}
    />
  )

  const tooltipTitle = info.state === 'error' && info.entry?.error
    ? String(info.entry.error)
    : info.state === 'uploading'
      ? 'Medya dosyası platforma yükleniyor...'
      : info.state === 'preparing'
        ? 'Meta konteyneri işliyor (transcode). Sayfa 6 saniyede bir otomatik yenilenir — hazır olunca yayına alınır.'
        : info.state === 'published' && info.entry?.needs_media_lookup && !isSafeHttps(info.entry?.url)
          ? 'Instagram yayını onaylandı; bağlantı ve metrikler için "Canlı Gönderileri Çek" butonunu kullanın.'
          : ''

  return tooltipTitle ? <Tooltip title={tooltipTitle}>{chip}</Tooltip> : chip
}

function PlatformStatusCell({ post, platformKey, subLabel = '' }) {
  const info = getPlatformPublishInfo(post, platformKey)
  const metrics = getPlatformMetrics(post, platformKey)
  const rawViews = getRawViews(post, platformKey)

  if (info.state === 'none') {
    return (
      <Typography variant="caption" color="text.secondary">
        Yok
      </Typography>
    )
  }

  return (
    <Stack spacing={0.25} sx={{ justifyContent: 'center', minWidth: 0 }}>
      <Stack direction="row" spacing={0.4} sx={{ alignItems: 'center' }}>
        <PlatformStatusChip post={post} platformKey={platformKey} />
        {info.state === 'published' && isSafeHttps(info.entry?.url) && (
          <OpenInNewIcon sx={{ fontSize: 12, color: 'text.secondary' }} />
        )}
      </Stack>
      <Typography variant="caption" color={metrics ? 'text.secondary' : 'text.disabled'} noWrap sx={{ fontSize: '0.69rem', lineHeight: 1.15 }}>
        {subLabel ? `${subLabel} · ` : ''}
        {metrics
          ? `${rawViews === null ? '— izl.' : `${formatCompactNumber(rawViews)} izl.`} · ${formatCompactNumber(metrics.likes)} beğ.`
          : 'Metrik yok'}
      </Typography>
    </Stack>
  )
}

export default function PostsMetricsTab({
  posts,
  profiles,
  isOwner,
  syncingMetrics,
  metricsWarnings = [],
  onSyncMetrics,
  importingLive,
  onImportLive,
  syncingCatalog,
  onSyncR2Catalog,
  runningScheduler = false,
  onRunSchedulerNow,
  autoPolling = false,
  onOpenChannels,
  onNewPost,
  onEditPost,
  onPublishPost,
  onRetryFailed,
  retryingKey = '',
  onDeletePost,
  onDeleteRemoteVideo,
  onTriggerWebhook,
  onNotify
}) {
  const [filterKey, setFilterKey] = useState('all')
  const [viewMode, setViewMode] = useState('table')
  const [searchText, setSearchText] = useState('')
  const [menuAnchor, setMenuAnchor] = useState(null)
  const [menuPost, setMenuPost] = useState(null)

  const profileMap = useMemo(() => new Map((profiles || []).map((p) => [p.platform, p])), [profiles])

  const kpis = useMemo(() => {
    const list = posts || []
    let published = 0
    let unpublished = 0
    let igViews = 0
    let igHasAnyView = false
    let igPublishedCount = 0
    let igMissingViewsCount = 0
    let ytViews = 0
    let totalViews = 0
    let totalLikes = 0
    let totalComments = 0
    for (const p of list) {
      const bucket = getPostPublishBucket(p)
      if (bucket === 'published') published++
      else unpublished++
      const t = getPostTotals(p)
      totalViews += t.views
      totalLikes += t.likes
      totalComments += t.comments

      const igTarget = getPrimaryIgTarget(p)
      const igInfo = getPlatformPublishInfo(p, igTarget)
      const igRaw = sumIgViews(p)
      if (igInfo.state === 'published') {
        igPublishedCount++
        if (igRaw === null) {
          igMissingViewsCount++
        }
      }
      if (igRaw !== null) {
        igHasAnyView = true
        igViews += igRaw
      }

      const ytRaw = getRawViews(p, 'youtube_shorts')
      if (ytRaw !== null) {
        ytViews += ytRaw
      }
    }
    return {
      total: list.length,
      published,
      unpublished,
      igViews,
      igHasAnyView,
      igPublishedCount,
      igMissingViewsCount,
      ytViews,
      totalViews,
      totalLikes,
      totalComments
    }
  }, [posts])

  const igInsightsAlert = useMemo(() => {
    const matchingWarnings = (Array.isArray(metricsWarnings) ? metricsWarnings : []).filter((w) => {
      const txt = String(w || '').toLowerCase()
      return (
        txt.includes('instagram_manage_insights') ||
        txt.includes('instagram insights') ||
        txt.includes('ig insights') ||
        txt.includes('izlenme izni')
      )
    })
    const hasMissingIgViews = kpis.igPublishedCount > 0 && kpis.igMissingViewsCount > 0
    if (!matchingWarnings.length && !hasMissingIgViews) return null
    return {
      warnings: matchingWarnings,
      missingCount: kpis.igMissingViewsCount,
      publishedCount: kpis.igPublishedCount
    }
  }, [metricsWarnings, kpis.igPublishedCount, kpis.igMissingViewsCount])

  const filteredPosts = useMemo(() => {
    const q = searchText.trim().toLowerCase()
    return (posts || [])
      .filter((p) => {
        if (filterKey === 'published' && getPostPublishBucket(p) !== 'published') return false
        if (filterKey === 'unpublished' && getPostPublishBucket(p) !== 'unpublished') return false
        if (filterKey === 'partial' && getPostPublishBucket(p) !== 'partial') return false
        if (filterKey === 'draft_shoot' && p.status !== 'taslak' && p.status !== 'cekilecek') return false
        if (q) {
          const hay = [p.title, p.hook, p.pillar, p.caption, p.campaign_slug, p.slug].join(' ').toLowerCase()
          if (!hay.includes(q)) return false
        }
        return true
      })
      .map((p) => {
        const totals = getPostTotals(p)
        const igTarget = getPrimaryIgTarget(p)
        const igRaw = sumIgViews(p)
        const ytRaw = getRawViews(p, 'youtube_shorts')
        return {
          ...p,
          igTarget,
          igViewsRaw: igRaw,
          igViews: igRaw === null ? -1 : igRaw,
          ytViewsRaw: ytRaw,
          ytViews: ytRaw === null ? -1 : ytRaw,
          totalLikes: totals.likes,
          totalViews: totals.views,
          totalComments: totals.comments,
          sharedCaptionMode: hasCustomCaptions(p) ? 'Özel' : 'Ortak'
        }
      })
  }, [posts, filterKey, searchText])

  const calendarGroups = useMemo(() => {
    const todayKey = getTodayTrtDateKey(0)
    const tomorrowKey = getTodayTrtDateKey(1)
    const map = new Map()
    for (const post of filteredPosts) {
      const sched = getPostScheduleSortInfo(post)
      if (!map.has(sched.dateKey)) {
        map.set(sched.dateKey, {
          dateKey: sched.dateKey,
          label: formatTrtDayLabel(sched.dateKey),
          relativeTag: sched.dateKey === todayKey ? 'Bugün' : sched.dateKey === tomorrowKey ? 'Yarın' : '',
          items: []
        })
      }
      map.get(sched.dateKey).items.push({ post, sched })
    }
    const groups = [...map.values()].sort((a, b) => {
      if (a.dateKey === 'undated') return 1
      if (b.dateKey === 'undated') return -1
      return a.dateKey.localeCompare(b.dateKey)
    })
    for (const g of groups) {
      g.items.sort((a, b) => a.sched.ms - b.sched.ms)
    }
    return groups
  }, [filteredPosts])

  const handleOpenMenu = (event, post) => {
    setMenuAnchor(event.currentTarget)
    setMenuPost(post)
  }

  const handleCloseMenu = () => {
    setMenuAnchor(null)
    setMenuPost(null)
  }

  const columns = useMemo(
    () => [
      {
        field: 'title',
        headerName: 'Gönderi',
        flex: 1.4,
        minWidth: 210,
        renderCell: ({ row }) => {
          const meta = []
          if (row.week) meta.push(`H${row.week}${row.day ? '·G' + row.day : ''}`)
          const schedTrt = formatTrtDateTime(row.platform_overrides?.scheduled_at)
          if (schedTrt) meta.push(schedTrt)
          else if (row.scheduled_date) meta.push(row.scheduled_date)
          meta.push(getPostStatusSummary(row))
          const isCustom = row.sharedCaptionMode === 'Özel'
          return (
            <Stack spacing={0.25} sx={{ minWidth: 0, width: '100%', py: 0.5 }}>
              <Typography variant="body2" noWrap title={row.title} sx={{ fontWeight: 700 }}>
                {row.title || '(Başlıksız)'}
              </Typography>
              <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', minWidth: 0 }}>
                <Typography variant="caption" color="text.secondary" noWrap>
                  {meta.join(' · ')}
                </Typography>
                <Chip
                  size="small"
                  color={isCustom ? 'warning' : 'success'}
                  variant="outlined"
                  label={row.sharedCaptionMode}
                  sx={{ height: 18, flexShrink: 0, '& .MuiChip-label': { px: 0.55, fontSize: '0.64rem' } }}
                />
                {row.featured_on_site && (
                  <Chip
                    size="small"
                    color="secondary"
                    variant="outlined"
                    label="Sitede"
                    sx={{ height: 18, flexShrink: 0, '& .MuiChip-label': { px: 0.55, fontSize: '0.64rem' } }}
                  />
                )}
              </Stack>
            </Stack>
          )
        }
      },
      {
        field: 'ig_reels',
        headerName: 'Instagram',
        width: 128,
        sortable: false,
        renderCell: ({ row }) => {
          const target = row.igTarget || getPrimaryIgTarget(row)
          return (
            <PlatformStatusCell
              post={row}
              platformKey={target}
              subLabel={IG_TARGET_SUBLABELS[target] || 'Reels'}
            />
          )
        }
      },
      {
        field: 'tiktok',
        headerName: 'TikTok',
        width: 98,
        sortable: false,
        renderCell: ({ row }) => <PlatformStatusCell post={row} platformKey="tiktok" />
      },
      {
        field: 'youtube_shorts',
        headerName: 'YT Shorts',
        width: 104,
        sortable: false,
        renderCell: ({ row }) => <PlatformStatusCell post={row} platformKey="youtube_shorts" />
      },
      {
        field: 'igViews',
        headerName: 'IG İzlenme',
        type: 'number',
        width: 90,
        align: 'right',
        headerAlign: 'right',
        renderCell: ({ row }) => {
          const raw = row.igViewsRaw
          if (raw === null) {
            const igTarget = row.igTarget || getPrimaryIgTarget(row)
            const isPub = getPlatformPublishInfo(row, igTarget).state === 'published'
            return (
              <Tooltip title={isPub ? 'IG izlenme verisi alınamadı (instagram_manage_insights izni gerekebilir).' : 'IG verisi yok'}>
                <Typography variant="body2" color={isPub ? 'warning.main' : 'text.disabled'} sx={{ fontWeight: isPub ? 700 : 400 }}>
                  —
                </Typography>
              </Tooltip>
            )
          }
          return (
            <Typography variant="body2" color={raw > 0 ? 'primary.main' : 'text.secondary'} sx={{ fontWeight: 700 }}>
              {formatCompactNumber(raw)}
            </Typography>
          )
        }
      },
      {
        field: 'ytViews',
        headerName: 'YT İzlenme',
        type: 'number',
        width: 90,
        align: 'right',
        headerAlign: 'right',
        renderCell: ({ row }) => {
          const raw = row.ytViewsRaw
          if (raw === null) {
            return (
              <Typography variant="body2" color="text.disabled">
                —
              </Typography>
            )
          }
          return (
            <Typography variant="body2" color={raw > 0 ? 'secondary.main' : 'text.secondary'} sx={{ fontWeight: 700 }}>
              {formatCompactNumber(raw)}
            </Typography>
          )
        }
      },
      {
        field: 'totalViews',
        headerName: 'Toplam İzlenme',
        type: 'number',
        width: 112,
        align: 'right',
        headerAlign: 'right',
        renderCell: ({ value }) => (
          <Typography variant="body2" color={value > 0 ? 'text.primary' : 'text.secondary'} sx={{ fontWeight: 800 }}>
            {formatCompactNumber(value)}
          </Typography>
        )
      },
      {
        field: 'totalLikes',
        headerName: 'Beğeni',
        type: 'number',
        width: 78,
        align: 'right',
        headerAlign: 'right',
        renderCell: ({ value }) => (
          <Typography variant="body2" color={value > 0 ? 'primary.main' : 'text.secondary'} sx={{ fontWeight: 700 }}>
            {formatCompactNumber(value)}
          </Typography>
        )
      },
      {
        field: 'totalComments',
        headerName: 'Yorum',
        type: 'number',
        width: 72,
        align: 'right',
        headerAlign: 'right',
        renderCell: ({ value }) => (
          <Typography variant="body2" color={value > 0 ? 'text.primary' : 'text.secondary'}>
            {formatCompactNumber(value)}
          </Typography>
        )
      },
      {
        field: 'actions',
        headerName: 'İşlemler',
        width: 204,
        sortable: false,
        filterable: false,
        renderCell: ({ row }) => {
          const rowFailed = getFailedTargets(row)
          const rowRetrying = Boolean(retryingKey && retryingKey.startsWith(`${row.id}:`))
          return (
            <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
              <Button
                size="small"
                variant="outlined"
                startIcon={<EditOutlinedIcon fontSize="small" />}
                onClick={(e) => {
                  e.stopPropagation()
                  onEditPost(row)
                }}
                sx={{ px: 1, fontSize: '0.75rem', whiteSpace: 'nowrap' }}
              >
                Düzenle
              </Button>
              {isOwner && rowFailed.length > 0 && onRetryFailed && (
                <Tooltip title="Hatalı platformları yeniden dene">
                  <span>
                    <IconButton
                      size="small"
                      color="error"
                      disabled={Boolean(retryingKey)}
                      aria-label={`${row.title} hatalıları yeniden dene`}
                      onClick={(e) => {
                        e.stopPropagation()
                        onRetryFailed(row)
                      }}
                    >
                      {rowRetrying ? <CircularProgress size={16} color="inherit" /> : <ReplayIcon fontSize="small" />}
                    </IconButton>
                  </span>
                </Tooltip>
              )}
              {isOwner && (
                <Tooltip title={hasProcessingInstagram(row) ? 'IG işlemini tamamla / kalan platformlara yayınla' : 'Seçili platformlara yayınla'}>
                  <IconButton
                    size="small"
                    color="primary"
                    aria-label={`${row.title} yayınla`}
                    onClick={(e) => {
                      e.stopPropagation()
                      onPublishPost(row)
                    }}
                  >
                    <SendRoundedIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              )}
              <IconButton
                size="small"
                aria-label={`${row.title} diğer işlemler`}
                onClick={(e) => {
                  e.stopPropagation()
                  handleOpenMenu(e, row)
                }}
              >
                <MoreVertIcon fontSize="small" />
              </IconButton>
            </Stack>
          )
        }
      }
    ],
    [isOwner, onEditPost, onPublishPost, onRetryFailed, retryingKey]
  )

  const kpiCards = [
    {
      label: 'Gönderi',
      value: kpis.total,
      sub: `${kpis.published} yayında · ${kpis.unpublished} bekliyor`,
      color: 'text.primary'
    },
    {
      label: 'IG İzlenme',
      value: kpis.igHasAnyView ? formatCompactNumber(kpis.igViews) : '—',
      sub: kpis.igMissingViewsCount > 0 ? `${kpis.igMissingViewsCount} yayında veri eksik` : `${kpis.igPublishedCount} IG (Reels + Hikâye)`,
      color: kpis.igMissingViewsCount > 0 && !kpis.igHasAnyView ? 'warning.main' : 'primary.main',
      icon: <InstagramIcon fontSize="small" sx={{ color: kpis.igMissingViewsCount > 0 && !kpis.igHasAnyView ? 'warning.main' : 'primary.main' }} />
    },
    {
      label: 'YT İzlenme',
      value: formatCompactNumber(kpis.ytViews),
      sub: 'YouTube Shorts',
      color: 'secondary.main',
      icon: <SmartDisplayOutlinedIcon fontSize="small" sx={{ color: 'secondary.main' }} />
    },
    {
      label: 'Toplam İzlenme',
      value: formatCompactNumber(kpis.totalViews),
      sub: 'Tüm platformlar',
      color: 'text.primary',
      icon: <VisibilityOutlinedIcon fontSize="small" sx={{ color: 'text.secondary' }} />
    },
    {
      label: 'Toplam Beğeni',
      value: formatCompactNumber(kpis.totalLikes),
      sub: 'IG + YT + TikTok',
      color: 'primary.main',
      icon: <ThumbUpOutlinedIcon fontSize="small" sx={{ color: 'primary.main' }} />
    },
    {
      label: 'Toplam Yorum',
      value: formatCompactNumber(kpis.totalComments),
      sub: 'Tüm platformlar',
      color: 'text.primary',
      icon: <ChatBubbleOutlineIcon fontSize="small" sx={{ color: 'text.secondary' }} />
    }
  ]

  const menuTargets = menuPost ? getPostTargets(menuPost) : []
  const menuProfileKey = menuPost ? PLATFORM_TO_PROFILE[menuPost.platform] || 'instagram' : 'instagram'
  const menuHookReady = Boolean(profileMap.get(menuProfileKey)?.webhook_configured)
  const menuHasYoutubeRemoteId = Boolean(menuPost?.publish_results?.youtube_shorts?.external_id)

  return (
    <Stack spacing={2}>
      {/* Instagram Insights Permission / Missing Views Warning */}
      {igInsightsAlert && (
        <Alert
          severity="warning"
          variant="outlined"
          action={
            onOpenChannels ? (
              <Button
                color="warning"
                size="small"
                variant="contained"
                startIcon={<HubOutlinedIcon fontSize="small" />}
                onClick={onOpenChannels}
                sx={{ whiteSpace: 'nowrap' }}
              >
                Kanallar &amp; OAuth&apos;ta Yeniden Bağla
              </Button>
            ) : undefined
          }
          sx={{ alignItems: { xs: 'flex-start', sm: 'center' } }}
        >
          <Typography variant="body2" sx={{ fontWeight: 700 }}>
            Instagram izlenme verileri eksik (<code>instagram_manage_insights</code>)
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.25 }}>
            {igInsightsAlert.warnings.length > 0
              ? igInsightsAlert.warnings[0]
              : `${igInsightsAlert.missingCount}/${igInsightsAlert.publishedCount} yayındaki Instagram gönderisinde izlenme sayısı alınamadı. Metrikleri görmek için Instagram OAuth bağlantısını insights izniyle yenileyin.`}
          </Typography>
        </Alert>
      )}

      {/* KPI Summary Strip */}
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
        {kpiCards.map((item) => (
          <Paper
            key={item.label}
            variant="outlined"
            sx={{
              p: 1.5,
              borderRadius: 2.5,
              display: 'flex',
              flexDirection: 'column',
              gap: 0.35
            }}
          >
            <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
              <Typography variant="caption" color="text.secondary" noWrap sx={{ fontWeight: 700 }}>
                {item.label}
              </Typography>
              {item.icon}
            </Stack>
            <Typography variant="h5" sx={{ color: item.color, lineHeight: 1.1 }}>
              {item.value}
            </Typography>
            {item.sub && (
              <Typography variant="caption" color="text.secondary" noWrap sx={{ fontSize: '0.70rem' }}>
                {item.sub}
              </Typography>
            )}
          </Paper>
        ))}
      </Box>

      {/* Filter Chips + Search + Refresh Metrics */}
      <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2.5 }}>
        <Stack spacing={1.25}>
          <Stack
            direction="row"
            spacing={0.75}
            sx={{
              flexWrap: { xs: 'nowrap', md: 'wrap' },
              overflowX: 'auto',
              pb: { xs: 0.5, md: 0 }
            }}
          >
            {FILTER_OPTIONS.map((opt) => (
              <Chip
                key={opt.key}
                label={opt.label}
                clickable
                color={filterKey === opt.key ? 'primary' : 'default'}
                variant={filterKey === opt.key ? 'filled' : 'outlined'}
                onClick={() => setFilterKey(opt.key)}
                sx={{ flexShrink: 0 }}
              />
            ))}
          </Stack>

          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={1}
            sx={{ alignItems: { xs: 'stretch', sm: 'center' }, justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}
          >
            <TextField
              size="small"
              placeholder="Başlık, kanca, kategori veya kampanya ara..."
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              sx={{ flex: 1, minWidth: { sm: 220 }, maxWidth: { sm: 420 } }}
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon fontSize="small" />
                    </InputAdornment>
                  )
                }
              }}
            />

            <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
              <ToggleButtonGroup
                size="small"
                exclusive
                value={viewMode}
                onChange={(_, next) => {
                  if (next) setViewMode(next)
                }}
                aria-label="Görünüm seçici"
              >
                <ToggleButton value="table" sx={{ px: 1.25, textTransform: 'none', gap: 0.5 }}>
                  <TableRowsOutlinedIcon fontSize="small" />
                  Tablo
                </ToggleButton>
                <ToggleButton value="calendar" sx={{ px: 1.25, textTransform: 'none', gap: 0.5 }}>
                  <CalendarMonthOutlinedIcon fontSize="small" />
                  Kuyruk &amp; Takvim
                </ToggleButton>
              </ToggleButtonGroup>

              {autoPolling && (
                <Chip
                  size="small"
                  color="warning"
                  variant="outlined"
                  icon={<AutorenewIcon fontSize="small" />}
                  label="Otomatik kontrol aktif (6s)"
                />
              )}

              {isOwner && onRunSchedulerNow && (
                <Button
                  variant="outlined"
                  color="primary"
                  disabled={runningScheduler || syncingMetrics || importingLive}
                  startIcon={runningScheduler ? <CircularProgress size={16} color="inherit" /> : <ScheduleSendIcon />}
                  onClick={onRunSchedulerNow}
                >
                  Zamanlayıcıyı Çalıştır
                </Button>
              )}
              {isOwner && onImportLive && (
                <Button
                  variant="outlined"
                  disabled={importingLive || syncingMetrics || syncingCatalog}
                  startIcon={importingLive ? <CircularProgress size={16} color="inherit" /> : <SyncIcon />}
                  onClick={onImportLive}
                >
                  Canlı Gönderileri Çek
                </Button>
              )}
              {isOwner && onSyncR2Catalog && (
                <Button
                  variant="outlined"
                  disabled={syncingCatalog || importingLive || syncingMetrics}
                  startIcon={syncingCatalog ? <CircularProgress size={16} color="inherit" /> : <SyncIcon />}
                  onClick={onSyncR2Catalog}
                >
                  R2 Videoları Yükle (6)
                </Button>
              )}
              <Button
                variant="outlined"
                color="secondary"
                disabled={syncingMetrics}
                startIcon={syncingMetrics ? <CircularProgress size={16} color="inherit" /> : <SyncIcon />}
                onClick={() => onSyncMetrics()}
              >
                Metrikleri Yenile
              </Button>
              <Button variant="contained" startIcon={<AddIcon />} onClick={onNewPost}>
                Yeni Gönderi
              </Button>
            </Stack>
          </Stack>
        </Stack>
      </Paper>

      {/* Main View: DataGrid Table OR Postiz/Mixpost-style Queue & Calendar */}
      {viewMode === 'table' ? (
        <Box sx={{ width: '100%', height: 600, minWidth: 0 }}>
          <DataGrid
            rows={filteredPosts}
            columns={columns}
            rowHeight={72}
            disableRowSelectionOnClick
            onRowClick={(params) => onEditPost(params.row)}
            localeText={TR_LOCALE_TEXT}
            initialState={{
              pagination: { paginationModel: { page: 0, pageSize: 10 } },
              sorting: { sortModel: [{ field: 'totalViews', sort: 'desc' }] }
            }}
            pageSizeOptions={[10, 25, 50]}
            sx={{
              '& .MuiDataGrid-cell': {
                px: 1
              },
              '& .MuiDataGrid-columnHeaderTitle': {
                fontWeight: 750
              },
              '& .MuiDataGrid-row': {
                cursor: 'pointer'
              },
              '& .MuiDataGrid-row:hover': {
                bgcolor: 'action.hover'
              }
            }}
          />
        </Box>
      ) : (
        <Stack spacing={2}>
          {calendarGroups.length === 0 ? (
            <Paper variant="outlined" sx={{ p: 4, borderRadius: 2.5, textAlign: 'center' }}>
              <Typography variant="body2" color="text.secondary">
                Bu filtreye uygun gönderi bulunamadı.
              </Typography>
            </Paper>
          ) : (
            calendarGroups.map((group) => (
              <Paper key={group.dateKey} variant="outlined" sx={{ p: { xs: 1.5, sm: 2 }, borderRadius: 2.5 }}>
                <Stack
                  direction="row"
                  spacing={1}
                  sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', mb: 1.25 }}
                >
                  <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                    <CalendarMonthOutlinedIcon fontSize="small" color="primary" />
                    <Typography variant="subtitle2" sx={{ fontWeight: 800 }}>
                      {group.label}
                    </Typography>
                    {group.relativeTag && (
                      <Chip
                        size="small"
                        color={group.relativeTag === 'Bugün' ? 'primary' : 'secondary'}
                        label={group.relativeTag}
                        sx={{ height: 20, fontWeight: 700 }}
                      />
                    )}
                  </Stack>
                  <Chip
                    size="small"
                    variant="outlined"
                    label={`${group.items.length} gönderi`}
                    sx={{ height: 20 }}
                  />
                </Stack>
                <Divider sx={{ mb: 1.25 }} />
                <Stack spacing={1.25}>
                  {group.items.map(({ post: row, sched }) => {
                    const igTarget = row.igTarget || getPrimaryIgTarget(row)
                    const mediaKind = detectMediaType(row.media_url, row.media_type)
                    const hasThumb = isSafeHttps(row.cover_url || row.media_url)
                    const hasError = getPostTargets(row).some(
                      (k) => getPlatformPublishInfo(row, k).state === 'error'
                    )
                    const isInFlight = hasProcessingInstagram(row)
                    return (
                      <Paper
                        key={row.id}
                        variant="outlined"
                        onClick={() => onEditPost(row)}
                        sx={{
                          p: 1.25,
                          borderRadius: 2,
                          cursor: 'pointer',
                          '&:hover': { bgcolor: 'action.hover', borderColor: 'primary.main' }
                        }}
                      >
                        <Stack
                          direction={{ xs: 'column', md: 'row' }}
                          spacing={1.25}
                          sx={{ alignItems: { xs: 'stretch', md: 'center' }, justifyContent: 'space-between' }}
                        >
                          <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', minWidth: 0, flex: 1 }}>
                            {/* Compact 9:16 Thumbnail */}
                            <Box
                              sx={{
                                width: 48,
                                height: 84,
                                flexShrink: 0,
                                borderRadius: 1.5,
                                overflow: 'hidden',
                                bgcolor: '#0c1915',
                                border: '1px solid',
                                borderColor: 'divider',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center'
                              }}
                            >
                              {hasThumb && isSafeHttps(row.cover_url) ? (
                                <img
                                  src={row.cover_url}
                                  alt={row.title || 'Kapak'}
                                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                                />
                              ) : hasThumb && mediaKind === 'video' ? (
                                <video
                                  src={row.media_url}
                                  muted
                                  playsInline
                                  preload="metadata"
                                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                                />
                              ) : hasThumb && mediaKind === 'image' ? (
                                <img
                                  src={row.media_url}
                                  alt={row.title || 'Görsel'}
                                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                                />
                              ) : mediaKind === 'image' ? (
                                <ImageOutlinedIcon fontSize="small" sx={{ color: 'grey.400' }} />
                              ) : (
                                <VideocamOutlinedIcon fontSize="small" sx={{ color: 'grey.400' }} />
                              )}
                            </Box>

                            <Stack spacing={0.5} sx={{ minWidth: 0, flex: 1 }}>
                              <Stack direction="row" spacing={0.75} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                                <Chip
                                  size="small"
                                  icon={<ScheduleIcon sx={{ fontSize: 13 }} />}
                                  label={sched.timeLabel}
                                  color={sched.kind === 'scheduled' ? 'primary' : 'default'}
                                  variant={sched.kind === 'scheduled' ? 'filled' : 'outlined'}
                                  sx={{ height: 22, fontWeight: 700 }}
                                />
                                {row.pillar && (
                                  <Chip size="small" variant="outlined" label={row.pillar} sx={{ height: 20 }} />
                                )}
                                {row.featured_on_site && (
                                  <Chip size="small" color="secondary" variant="outlined" label="Sitede" sx={{ height: 20 }} />
                                )}
                                {row.totalViews > 0 && (
                                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                                    {formatCompactNumber(row.totalViews)} izl. · {formatCompactNumber(row.totalLikes)} beğ.
                                  </Typography>
                                )}
                              </Stack>

                              <Typography variant="body2" noWrap sx={{ fontWeight: 750 }}>
                                {row.title || '(Başlıksız)'}
                              </Typography>

                              <Stack direction="row" spacing={0.6} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
                                <PlatformStatusChip
                                  post={row}
                                  platformKey={igTarget}
                                  prefix={`IG ${IG_TARGET_SUBLABELS[igTarget] || 'Reels'}`}
                                />
                                <PlatformStatusChip post={row} platformKey="youtube_shorts" prefix="YT" />
                                <PlatformStatusChip post={row} platformKey="tiktok" prefix="TT" />
                              </Stack>
                            </Stack>
                          </Stack>

                          {/* Quick Card Actions */}
                          <Stack
                            direction="row"
                            spacing={0.75}
                            sx={{ alignItems: 'center', justifyContent: 'flex-end', flexShrink: 0 }}
                          >
                            <Button
                              size="small"
                              variant="outlined"
                              startIcon={<EditOutlinedIcon fontSize="small" />}
                              onClick={(e) => {
                                e.stopPropagation()
                                onEditPost(row)
                              }}
                            >
                              Düzenle
                            </Button>
                            {isOwner && (
                              <Button
                                size="small"
                                variant={hasError ? 'contained' : 'outlined'}
                                color={hasError ? 'error' : isInFlight ? 'warning' : 'primary'}
                                startIcon={<SendRoundedIcon fontSize="small" />}
                                onClick={(e) => {
                                  e.stopPropagation()
                                  onPublishPost(row)
                                }}
                              >
                                {hasError ? 'Tekrar Dene' : isInFlight ? 'Kontrol Et' : 'Yayınla'}
                              </Button>
                            )}
                            <IconButton
                              size="small"
                              aria-label={`${row.title} diğer işlemler`}
                              onClick={(e) => {
                                e.stopPropagation()
                                handleOpenMenu(e, row)
                              }}
                            >
                              <MoreVertIcon fontSize="small" />
                            </IconButton>
                          </Stack>
                        </Stack>
                      </Paper>
                    )
                  })}
                </Stack>
              </Paper>
            ))
          )}
        </Stack>
      )}

      {/* Row Action Menu */}
      <Menu
        anchorEl={menuAnchor}
        open={Boolean(menuAnchor && menuPost)}
        onClose={handleCloseMenu}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        <MenuItem
          onClick={async () => {
            if (!menuPost) return
            const ok = await copyToClipboard(formatCopyBundle(menuPost))
            handleCloseMenu()
            onNotify(ok ? 'Metin ve hashtagler kopyalandı.' : 'Kopyalanamadı.', ok ? 'success' : 'error')
          }}
        >
          <ListItemIcon>
            <ContentCopyIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Metin + Hashtag Kopyala</ListItemText>
        </MenuItem>
        <MenuItem
          onClick={async () => {
            if (!menuPost) return
            const utm = menuPost.utm_url || computeUtm(menuPost.platform, menuPost.campaign_slug)
            const ok = await copyToClipboard(utm)
            handleCloseMenu()
            onNotify(ok ? 'UTM bağlantısı kopyalandı.' : 'Kopyalanamadı.', ok ? 'success' : 'error')
          }}
        >
          <ListItemIcon>
            <LinkIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>UTM Linki Kopyala</ListItemText>
        </MenuItem>
        <MenuItem
          onClick={() => {
            const target = menuPost
            handleCloseMenu()
            if (target && typeof window.pinsetTransferToJournal === 'function') {
              window.pinsetTransferToJournal(target)
            }
          }}
        >
          <ListItemIcon>
            <MenuBookOutlinedIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Günlük Taslağına Aktar</ListItemText>
        </MenuItem>
        {isOwner && menuHookReady && (
          <MenuItem
            onClick={() => {
              const target = menuPost
              handleCloseMenu()
              if (target) onTriggerWebhook(target)
            }}
          >
            <ListItemIcon>
              <WebhookIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText>Webhook ile Tetikle</ListItemText>
          </MenuItem>
        )}
        {isOwner && onRetryFailed && menuPost && getFailedTargets(menuPost).length > 0 && (
          <MenuItem
            sx={{ color: 'error.main' }}
            disabled={Boolean(retryingKey)}
            onClick={() => {
              const target = menuPost
              handleCloseMenu()
              if (target) onRetryFailed(target)
            }}
          >
            <ListItemIcon sx={{ color: 'error.main' }}>
              <ReplayIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText>Hatalıları Yeniden Dene</ListItemText>
          </MenuItem>
        )}
        {isOwner && (
          <MenuItem
            onClick={() => {
              const target = menuPost
              handleCloseMenu()
              if (target) onSyncMetrics(target.id)
            }}
          >
            <ListItemIcon>
              <SyncIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText>
              {menuPost && hasProcessingInstagram(menuPost)
                ? 'IG İşlemini Kontrol Et / Tamamla'
                : 'Bu Gönderinin Metriklerini Yenile'}
            </ListItemText>
          </MenuItem>
        )}
        {isOwner && menuHasYoutubeRemoteId && onDeleteRemoteVideo && (
          <MenuItem
            sx={{ color: 'error.main' }}
            onClick={() => {
              const target = menuPost
              handleCloseMenu()
              if (target) onDeleteRemoteVideo(target, 'youtube_shorts')
            }}
          >
            <ListItemIcon sx={{ color: 'error.main' }}>
              <DeleteForeverOutlinedIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText>YouTube&apos;dan Sil</ListItemText>
          </MenuItem>
        )}
        <MenuItem
          sx={{ color: 'error.main' }}
          onClick={() => {
            const target = menuPost
            handleCloseMenu()
            if (target) onDeletePost(target)
          }}
        >
          <ListItemIcon sx={{ color: 'error.main' }}>
            <DeleteOutlineIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Sil</ListItemText>
        </MenuItem>
      </Menu>

      {/* Hidden quick info for screen readers */}
      <Typography variant="caption" color="text.secondary" sx={{ px: 0.5 }}>
        Platform sütunları: {PRIMARY_VIDEO_PLATFORMS.map((k) => PLATFORM_SHORT_LABELS[k]).join(', ')} · {filteredPosts.length} gönderi gösteriliyor
        {menuTargets.length ? '' : ''}
      </Typography>
    </Stack>
  )
}

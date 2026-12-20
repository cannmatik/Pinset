import { useMemo, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  InputAdornment,
  Link,
  Paper,
  Stack,
  TextField,
  Typography
} from '@mui/material'
import SearchIcon from '@mui/icons-material/Search'
import PlayCircleOutlineIcon from '@mui/icons-material/PlayCircleOutlined'
import EditCalendarOutlinedIcon from '@mui/icons-material/EditCalendarOutlined'
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutlined'
import WarningAmberIcon from '@mui/icons-material/WarningAmber'
import CloudDoneOutlinedIcon from '@mui/icons-material/CloudDoneOutlined'
import CloudOffOutlinedIcon from '@mui/icons-material/CloudOffOutlined'
import OpenInNewIcon from '@mui/icons-material/OpenInNew'
import RefreshIcon from '@mui/icons-material/Refresh'
import { formatCompactNumber, formatTrtDateTime, isSafeHttps } from '../constants'

const SERIES_GROUPS = [
  { key: 'all', label: 'Tümü' },
  { key: 'diziler', label: 'Beşiktaş Mantar Savaşları · Sezon 1' },
  { key: 'tekil-kisalar', label: 'Tekil Kısalar' },
  { key: 'reklamlar', label: 'Reklamlar' },
  { key: 'tanitimlar', label: 'Tanıtımlar' },
  { key: 'arsiv', label: 'Arşiv (Pilot v1)' }
]

const CATEGORY_LABEL_MAP = {
  diziler: 'Beşiktaş Mantar Savaşları · Sezon 1',
  'tekil-kisalar': 'Tekil Kısalar',
  reklamlar: 'Reklamlar',
  tanitimlar: 'Tanıtımlar',
  arsiv: 'Arşiv (Pilot v1)'
}

function resolveCategory(item) {
  const c = String(item?.category || item?.series_group || '').toLowerCase()
  if (c === 'season_1' || c === 'diziler') return 'diziler'
  if (c === 'standalone' || c === 'tekil-kisalar') return 'tekil-kisalar'
  if (c === 'ads' || c === 'reklamlar') return 'reklamlar'
  if (c === 'promos' || c === 'tanitimlar') return 'tanitimlar'
  return 'arsiv'
}

function getPublishBadge(entry, liveUrl) {
  const st = String(entry?.status || '').toLowerCase()
  if (entry?.ok && (!st || st === 'published')) return { color: 'success', label: 'Yayında' }
  if (st === 'published') return { color: 'success', label: 'Yayında' }
  if (st === 'scheduled') return { color: 'primary', label: 'Planlandı' }
  if (st === 'preparing' || st === 'processing' || st === 'uploading') return { color: 'warning', label: 'İşleniyor' }
  if (st === 'inbox' || st === 'inbox_draft' || st === 'draft') return { color: 'info', label: 'Taslak' }
  if (entry && entry.ok === false) return { color: 'error', label: 'Hata' }
  if (isSafeHttps(liveUrl)) return { color: 'success', label: 'Yayında' }
  return { color: 'default', label: 'Yok' }
}

function getScoreColor(score) {
  const n = Number(score || 0)
  if (n >= 90) return 'success'
  if (n >= 80) return 'warning'
  return 'error'
}

function formatFileSize(item) {
  if (item?.file_size_mb !== undefined && item?.file_size_mb !== null) {
    return `${Number(item.file_size_mb).toFixed(1)} MB`
  }
  const bytes = Number(item?.size_bytes || 0)
  if (!Number.isFinite(bytes) || bytes <= 0) return '—'
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export default function SeriesCatalogTab({
  catalog = [],
  loading = false,
  error = '',
  posts = [],
  onRefresh,
  onPlanOrEditVideo
}) {
  const [groupFilter, setGroupFilter] = useState('all')
  const [searchText, setSearchText] = useState('')
  const [previewItem, setPreviewItem] = useState(null)

  const filtered = useMemo(() => {
    const q = searchText.trim().toLowerCase()
    return (Array.isArray(catalog) ? catalog : []).filter((item) => {
      const cat = resolveCategory(item)
      if (groupFilter !== 'all' && cat !== groupFilter) return false
      if (q) {
        const hay = [
          item.title,
          item.id,
          item.file_name,
          item.episode_code,
          item.series_label,
          item.post_slug
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [catalog, groupFilter, searchText])

  const groupCounts = useMemo(() => {
    const map = { all: 0 }
    for (const item of Array.isArray(catalog) ? catalog : []) {
      map.all += 1
      const cat = resolveCategory(item)
      map[cat] = (map[cat] || 0) + 1
    }
    return map
  }, [catalog])

  const qaPassCount = useMemo(
    () => (Array.isArray(catalog) ? catalog.filter((i) => String(i.qa_status || '').toUpperCase() === 'PASS' || i.qa_pass).length : 0),
    [catalog]
  )

  const handlePlanClick = (item) => {
    const match =
      (item.post_id && posts.find((p) => p.id === item.post_id)) ||
      (item.post_slug && posts.find((p) => p.slug === item.post_slug || p.campaign_slug === item.post_slug)) ||
      posts.find((p) => p.slug === item.id || p.campaign_slug === item.id) ||
      null
    onPlanOrEditVideo?.(item, match)
  }

  return (
    <Stack spacing={2}>
      {/* Header */}
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1.25}
        sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'center' }, flexWrap: 'wrap' }}
      >
        <Box>
          <Typography variant="overline" color="primary" sx={{ fontWeight: 800 }}>
            Video Kütüphanesi &amp; Sezon Takibi
          </Typography>
          <Typography variant="h6">
            Diziler &amp; Videolar ({catalog.length} video · {qaPassCount} QA onaylı)
          </Typography>
        </Box>
        {onRefresh && (
          <Button
            size="small"
            variant="outlined"
            disabled={loading}
            startIcon={loading ? <CircularProgress size={16} color="inherit" /> : <RefreshIcon />}
            onClick={onRefresh}
          >
            Kataloğu Yenile
          </Button>
        )}
      </Stack>

      {error && (
        <Alert severity="warning" variant="outlined">
          Katalog alınamadı: {error}
        </Alert>
      )}

      {/* Group Filter & Search */}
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
            {SERIES_GROUPS.map((g) => (
              <Chip
                key={g.key}
                clickable
                color={groupFilter === g.key ? 'primary' : 'default'}
                variant={groupFilter === g.key ? 'filled' : 'outlined'}
                label={`${g.label} (${groupCounts[g.key] || 0})`}
                onClick={() => setGroupFilter(g.key)}
                sx={{ flexShrink: 0 }}
              />
            ))}
          </Stack>
          <TextField
            size="small"
            placeholder="Video adı, bölüm kodu veya dosya adı ara..."
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            sx={{ maxWidth: { sm: 420 } }}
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
        </Stack>
      </Paper>

      {/* Catalog Grid */}
      {loading && catalog.length === 0 ? (
        <Paper variant="outlined" sx={{ p: 4, borderRadius: 3, textAlign: 'center' }}>
          <CircularProgress size={28} />
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
            18 videoluk Pinset kataloğu yükleniyor...
          </Typography>
        </Paper>
      ) : filtered.length === 0 ? (
        <Paper variant="outlined" sx={{ p: 4, borderRadius: 3, textAlign: 'center' }}>
          <Typography variant="body2" color="text.secondary">
            Bu filtreye uygun video bulunamadı.
          </Typography>
        </Paper>
      ) : (
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: {
              xs: '1fr',
              md: 'repeat(2, minmax(0, 1fr))',
              xl: 'repeat(3, minmax(0, 1fr))'
            },
            gap: 1.75
          }}
        >
          {filtered.map((item) => {
            const cat = resolveCategory(item)
            const hasCdn = isSafeHttps(item.cdn_url)
            const pubRes = item.publish_results || {}
            const liveUrls = item.live_urls || {}
            const vbp = item.views_by_platform || {}
            const igMeta = getPublishBadge(pubRes.instagram_reels, liveUrls.instagram_reels)
            const ytMeta = getPublishBadge(pubRes.youtube_shorts, liveUrls.youtube_shorts)
            const ttMeta = getPublishBadge(pubRes.tiktok, liveUrls.tiktok)
            const score = Number(item.virality_score ?? 0)
            const qaPass = String(item.qa_status || '').toUpperCase() === 'PASS' || Boolean(item.qa_pass)
            const igUrl = liveUrls.instagram_reels || pubRes.instagram_reels?.url
            const ytUrl = liveUrls.youtube_shorts || pubRes.youtube_shorts?.url
            return (
              <Paper
                key={item.id || item.file_name}
                variant="outlined"
                sx={{
                  p: 2,
                  borderRadius: 2.5,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 1.25
                }}
              >
                <Stack direction="row" spacing={1} sx={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <Box sx={{ minWidth: 0 }}>
                    <Typography variant="caption" color="primary" sx={{ fontWeight: 700, display: 'block' }}>
                      {item.series_label || CATEGORY_LABEL_MAP[cat]}
                      {item.episode_code ? ` · ${item.episode_code}` : ''}
                    </Typography>
                    <Typography variant="subtitle1" sx={{ fontWeight: 750, lineHeight: 1.25 }}>
                      {item.title}
                    </Typography>
                  </Box>
                  <Chip
                    size="small"
                    color={getScoreColor(score)}
                    label={`Viral: ${score}/100`}
                    sx={{ flexShrink: 0, fontWeight: 800 }}
                  />
                </Stack>

                {/* QA + Tech Chips */}
                <Stack direction="row" spacing={0.6} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
                  <Chip
                    size="small"
                    variant={qaPass ? 'filled' : 'outlined'}
                    color={qaPass ? 'success' : 'warning'}
                    icon={qaPass ? <CheckCircleOutlineIcon /> : <WarningAmberIcon />}
                    label={qaPass ? 'QA Geçti' : (item.qa_status || 'Revizyon')}
                    sx={{ height: 22 }}
                  />
                  {item.duration_sec > 0 && (
                    <Chip
                      size="small"
                      variant="outlined"
                      label={`${Number(item.duration_sec).toFixed(1)} sn`}
                      sx={{ height: 22 }}
                    />
                  )}
                  <Chip
                    size="small"
                    variant="outlined"
                    label={formatFileSize(item)}
                    sx={{ height: 22 }}
                  />
                  <Chip
                    size="small"
                    variant="outlined"
                    color={hasCdn ? 'success' : 'default'}
                    icon={hasCdn ? <CloudDoneOutlinedIcon /> : <CloudOffOutlinedIcon />}
                    label={hasCdn ? 'R2 Hazır' : 'Yerel Dosya'}
                    sx={{ height: 22 }}
                  />
                </Stack>

                {item.scheduled_at && (
                  <Typography variant="caption" color="primary.main" sx={{ fontWeight: 700 }}>
                    Planlı: {formatTrtDateTime(item.scheduled_at) || item.scheduled_at}
                  </Typography>
                )}

                {/* Channel publish status chips */}
                <Stack direction="row" spacing={0.6} useFlexGap sx={{ flexWrap: 'wrap' }}>
                  <Chip
                    size="small"
                    variant={igMeta.label === 'Yok' ? 'outlined' : 'filled'}
                    color={igMeta.color}
                    label={`IG: ${igMeta.label}${vbp.instagram ? ` (${formatCompactNumber(vbp.instagram)})` : ''}`}
                    component={isSafeHttps(igUrl) ? 'a' : 'div'}
                    href={isSafeHttps(igUrl) ? igUrl : undefined}
                    target={isSafeHttps(igUrl) ? '_blank' : undefined}
                    rel={isSafeHttps(igUrl) ? 'noopener noreferrer' : undefined}
                    clickable={isSafeHttps(igUrl)}
                    sx={{ height: 22 }}
                  />
                  <Chip
                    size="small"
                    variant={ytMeta.label === 'Yok' ? 'outlined' : 'filled'}
                    color={ytMeta.color}
                    label={`YT: ${ytMeta.label}${vbp.youtube ? ` (${formatCompactNumber(vbp.youtube)})` : ''}`}
                    component={isSafeHttps(ytUrl) ? 'a' : 'div'}
                    href={isSafeHttps(ytUrl) ? ytUrl : undefined}
                    target={isSafeHttps(ytUrl) ? '_blank' : undefined}
                    rel={isSafeHttps(ytUrl) ? 'noopener noreferrer' : undefined}
                    clickable={isSafeHttps(ytUrl)}
                    sx={{ height: 22 }}
                  />
                  <Chip
                    size="small"
                    variant={ttMeta.label === 'Yok' ? 'outlined' : 'filled'}
                    color={ttMeta.color}
                    label={`TT: ${ttMeta.label}`}
                    sx={{ height: 22 }}
                  />
                </Stack>

                {/* Actions */}
                <Stack direction="row" spacing={1} useFlexGap sx={{ mt: 'auto', pt: 0.5, flexWrap: 'wrap' }}>
                  <Button
                    size="small"
                    variant="contained"
                    startIcon={<EditCalendarOutlinedIcon />}
                    onClick={() => handlePlanClick(item)}
                  >
                    Planla / Düzenle
                  </Button>
                  {hasCdn && (
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<PlayCircleOutlineIcon />}
                      onClick={() => setPreviewItem(item)}
                    >
                      Önizle
                    </Button>
                  )}
                </Stack>
              </Paper>
            )
          })}
        </Box>
      )}

      {/* Video Preview Dialog */}
      <Dialog
        open={Boolean(previewItem)}
        onClose={() => setPreviewItem(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>{previewItem?.title || 'Video Önizleme'}</DialogTitle>
        <DialogContent>
          <Stack spacing={1.25}>
            {previewItem && isSafeHttps(previewItem.cdn_url) && (
              <video
                src={previewItem.cdn_url}
                controls
                playsInline
                preload="metadata"
                className="pinset-studio-video-preview"
                style={{ maxHeight: 460 }}
              />
            )}
            {previewItem?.cdn_url && isSafeHttps(previewItem.cdn_url) && (
              <Link
                href={previewItem.cdn_url}
                target="_blank"
                rel="noopener noreferrer"
                variant="caption"
                sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, wordBreak: 'break-all' }}
              >
                {previewItem.cdn_url} <OpenInNewIcon sx={{ fontSize: 12 }} />
              </Link>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPreviewItem(null)}>Kapat</Button>
        </DialogActions>
      </Dialog>
    </Stack>
  )
}

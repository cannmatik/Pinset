import { useMemo } from 'react'
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Divider,
  Paper,
  Stack,
  Typography
} from '@mui/material'
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined'
import SportsEsportsOutlinedIcon from '@mui/icons-material/SportsEsportsOutlined'
import ChatBubbleOutlineIcon from '@mui/icons-material/ChatBubbleOutlined'
import PaidOutlinedIcon from '@mui/icons-material/PaidOutlined'
import HealthAndSafetyOutlinedIcon from '@mui/icons-material/HealthAndSafetyOutlined'
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutlined'
import WarningAmberIcon from '@mui/icons-material/WarningAmber'
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined'
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutlined'
import ArrowForwardIcon from '@mui/icons-material/ArrowForward'
import RefreshIcon from '@mui/icons-material/Refresh'
import InsightsOutlinedIcon from '@mui/icons-material/InsightsOutlined'
import SearchOutlinedIcon from '@mui/icons-material/SearchOutlined'
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis
} from 'recharts'
import { formatCompactNumber } from '../constants'
import HumanContentCoachCard from './HumanContentCoachCard'

function formatUsd(val) {
  if (val === null || val === undefined || val === '') return '—'
  const n = Number(val)
  if (!Number.isFinite(n)) return '—'
  return `$${n.toFixed(2)}`
}

function shortDate(dateStr) {
  const s = String(dateStr || '')
  const m = /^\d{4}-(\d{2})-(\d{2})$/.exec(s)
  return m ? `${m[2]}/${m[1]}` : s
}

function formatSunsetTr(dateStr) {
  const s = String(dateStr || '')
  if (s === '2027-10-08') return '8 Ekim 2027'
  if (!s) return '—'
  const d = new Date(s)
  if (!Number.isFinite(d.getTime())) return s
  return d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })
}

function getSeverityMeta(sev) {
  const s = String(sev || 'info').toLowerCase()
  if (s === 'ok' || s === 'success') {
    return { color: 'success', icon: <CheckCircleOutlineIcon fontSize="small" color="success" /> }
  }
  if (s === 'warn' || s === 'warning') {
    return { color: 'warning', icon: <WarningAmberIcon fontSize="small" color="warning" /> }
  }
  if (s === 'error') {
    return { color: 'error', icon: <ErrorOutlineIcon fontSize="small" color="error" /> }
  }
  return { color: 'info', icon: <InfoOutlinedIcon fontSize="small" color="info" /> }
}

function normalizeTargetTab(raw) {
  const t = String(raw || '').toLowerCase()
  if (t === 'series' || t === 'catalog') return 'catalog'
  if (t === 'reports') return 'reports'
  if (t === 'posts') return 'posts'
  if (t === 'comments') return 'comments'
  if (t === 'ads') return 'ads'
  if (t === 'channels' || t === 'tools') return 'channels'
  return ''
}

const TAB_LABELS = {
  reports: 'Raporlar',
  catalog: 'Diziler & Videolar',
  posts: 'Gönderiler & Takvim',
  comments: 'Yorumlar',
  ads: 'Reklamlar',
  channels: 'Kanallar & Araçlar'
}

const TOOLTIP_STYLE = {
  backgroundColor: 'var(--mui-palette-background-paper)',
  border: '1px solid var(--mui-palette-divider)',
  borderRadius: 8,
  color: 'var(--mui-palette-text-primary)',
  fontSize: 12
}

export default function OverviewReportsTab({
  hubData,
  hubLoading,
  hubError,
  adsData,
  commentsData,
  socialPosts = [],
  chartsReady = true,
  onRefreshAll,
  onNavigateTab,
  onOpenDraft
}) {
  const reports = hubData?.reports || {}
  const socialTotals = reports?.social_totals || {}
  const health = hubData?.health || {}

  // Compute channel comparison rows from socialPosts (gives exact views/likes/comments per channel)
  // falling back cleanly to hubData.reports.social_totals
  const channelComparison = useMemo(() => {
    const agg = {
      Instagram: { channel: 'Instagram', views: 0, likes: 0, comments: 0 },
      YouTube: { channel: 'YouTube', views: 0, likes: 0, comments: 0 }
    }
    let sawAnyPostMetrics = false
    for (const p of socialPosts || []) {
      const res = p?.publish_results || {}
      for (const [k, v] of Object.entries(res)) {
        const m = v?.metrics
        if (!m) continue
        sawAnyPostMetrics = true
        if (k.startsWith('instagram')) {
          agg.Instagram.views += Number(m.views || 0)
          agg.Instagram.likes += Number(m.likes || 0)
          agg.Instagram.comments += Number(m.comments || 0)
        } else if (k.startsWith('youtube')) {
          agg.YouTube.views += Number(m.views || 0)
          agg.YouTube.likes += Number(m.likes || 0)
          agg.YouTube.comments += Number(m.comments || 0)
        }
      }
    }
    if (!sawAnyPostMetrics && (socialTotals.ig_views || socialTotals.yt_views)) {
      agg.Instagram.views = Number(socialTotals.ig_views || 0)
      agg.YouTube.views = Number(socialTotals.yt_views || 0)
    }
    return [agg.Instagram, agg.YouTube]
  }, [socialPosts, socialTotals.ig_views, socialTotals.yt_views])

  const hasChannelData = channelComparison.some((r) => r.views > 0 || r.likes > 0 || r.comments > 0)

  const totalViewsIgYt = useMemo(() => {
    if (socialTotals.ig_views !== undefined || socialTotals.yt_views !== undefined) {
      return Number(socialTotals.ig_views || 0) + Number(socialTotals.yt_views || 0)
    }
    return channelComparison.reduce((sum, r) => sum + r.views, 0)
  }, [socialTotals.ig_views, socialTotals.yt_views, channelComparison])

  // Aggregate 7d game downloads/plays by date
  const gameDownloadsSeries = useMemo(() => {
    const rows = Array.isArray(reports?.game_downloads_7d) ? reports.game_downloads_7d : []
    const byDate = new Map()
    for (const row of rows) {
      const key = String(row?.date || '')
      if (!key) continue
      const prev = byDate.get(key) || { date: key, label: shortDate(key), starts: 0, complete: 0, played: 0 }
      prev.starts += Number(row?.starts || 0)
      prev.complete += Number(row?.complete || 0)
      prev.played += Number(row?.played || 0)
      byDate.set(key, prev)
    }
    return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date))
  }, [reports?.game_downloads_7d])

  const gameTotals7d = useMemo(() => {
    return gameDownloadsSeries.reduce(
      (acc, r) => ({
        starts: acc.starts + r.starts,
        complete: acc.complete + r.complete,
        played: acc.played + r.played
      }),
      { starts: 0, complete: 0, played: 0 }
    )
  }, [gameDownloadsSeries])

  // Aggregate site_opens_7d array
  const { siteOpensTotal, topCampaigns } = useMemo(() => {
    const raw = reports?.site_opens_7d
    if (!Array.isArray(raw)) {
      return { siteOpensTotal: 0, topCampaigns: [] }
    }
    let total = 0
    const byKey = new Map()
    for (const row of raw) {
      const launches = Number(row?.launches ?? row?.opens ?? 0)
      total += launches
      const source = row?.source || 'site'
      const campaign = row?.campaign || ''
      const medium = row?.medium || ''
      const k = `${source}|${campaign}|${medium}`
      const prev = byKey.get(k) || { source, campaign, medium, launches: 0 }
      prev.launches += launches
      byKey.set(k, prev)
    }
    const sorted = [...byKey.values()].sort((a, b) => b.launches - a.launches).slice(0, 6)
    return { siteOpensTotal: total, topCampaigns: sorted }
  }, [reports?.site_opens_7d])

  const adsDailySeries = useMemo(() => {
    const rows = Array.isArray(adsData?.daily_series) ? adsData.daily_series : []
    return rows.map((r) => ({
      date: r.date,
      label: shortDate(r.date),
      spend: Number(r.spend || 0),
      clicks: Number(r.link_clicks ?? r.inline_link_clicks ?? r.clicks ?? 0),
      video_views: Number(r.video_views || 0)
    }))
  }, [adsData?.daily_series])

  const unansweredCount = commentsData?.summary?.unreplied ?? commentsData?.summary?.unanswered
  const metaSpend = adsData?.amount_spent_usd ?? adsData?.account?.amount_spent_usd ?? null
  const metaBalance = adsData?.account_balance_usd ?? adsData?.account?.account_balance_usd ?? adsData?.account?.balance_usd ?? null
  const graphVersion = adsData?.graph_version || adsData?.api_version || health?.graph_api_version || 'v23.0'
  const graphSunset = adsData?.graph_sunset || health?.graph_api_sunset || '2027-10-08'

  const catalog = Array.isArray(hubData?.catalog) ? hubData.catalog : []
  const qaPassCount = catalog.filter((i) => String(i?.qa_status || '').toUpperCase() === 'PASS').length

  const ga4 = reports?.ga4 || null
  const gsc = reports?.search_console || null
  const ga4DailySeries = useMemo(() => {
    const rows = Array.isArray(ga4?.daily_series) ? ga4.daily_series : []
    return rows.map((r) => ({
      date: r.date,
      label: shortDate(r.date),
      active_users: Number(r.active_users || 0),
      sessions: Number(r.sessions || 0),
      page_views: Number(r.page_views || 0),
      key_events: Number(r.key_events || 0)
    }))
  }, [ga4?.daily_series])
  const ga4Channels = Array.isArray(ga4?.channels) ? ga4.channels : []
  const ga4Funnel = Array.isArray(ga4?.funnel_events) ? ga4.funnel_events : []
  const gscQueries = Array.isArray(gsc?.top_queries) ? gsc.top_queries : []

  const optimizationChecks = Array.isArray(hubData?.optimization_checks)
    ? hubData.optimization_checks
    : []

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
            Birleşik Analitik &amp; Sağlık
          </Typography>
          <Typography variant="h6">Komuta Merkezi Özeti</Typography>
        </Box>
        <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
          <Chip
            size="small"
            color={graphVersion === 'v23.0' ? 'success' : 'warning'}
            variant="outlined"
            icon={<HealthAndSafetyOutlinedIcon fontSize="small" />}
            label={`Graph API ${graphVersion} · ${formatSunsetTr(graphSunset)}`}
          />
          <Button
            size="small"
            variant="outlined"
            disabled={hubLoading}
            startIcon={hubLoading ? <CircularProgress size={16} color="inherit" /> : <RefreshIcon />}
            onClick={onRefreshAll}
          >
            Özeti Yenile
          </Button>
        </Stack>
      </Stack>

      {hubError && (
        <Alert severity="warning" variant="outlined">
          Komuta Merkezi özeti kısmen alınamadı: {hubError}
        </Alert>
      )}

      {/* KPI Summary Cards */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: {
            xs: 'repeat(1, minmax(0, 1fr))',
            sm: 'repeat(2, minmax(0, 1fr))',
            lg: 'repeat(5, minmax(0, 1fr))'
          },
          gap: 1.5
        }}
      >
        <Paper variant="outlined" sx={{ p: 1.75, borderRadius: 2.5 }}>
          <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
              Toplam İzlenme (IG + YT)
            </Typography>
            <VisibilityOutlinedIcon fontSize="small" sx={{ color: 'primary.main' }} />
          </Stack>
          <Typography variant="h5" sx={{ mt: 0.5, fontWeight: 700 }}>
            {formatCompactNumber(totalViewsIgYt)}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {socialTotals?.published_count ?? 0} yayında · {socialTotals?.scheduled_count ?? 0} planlı
          </Typography>
        </Paper>

        <Paper variant="outlined" sx={{ p: 1.75, borderRadius: 2.5 }}>
          <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
              7g Oyun İndirme / Oynama
            </Typography>
            <SportsEsportsOutlinedIcon fontSize="small" sx={{ color: 'secondary.main' }} />
          </Stack>
          <Typography variant="h5" sx={{ mt: 0.5, fontWeight: 700 }}>
            {formatCompactNumber(gameTotals7d.complete)} / {formatCompactNumber(gameTotals7d.played)}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {formatCompactNumber(siteOpensTotal)} site açılışı (7g)
          </Typography>
        </Paper>

        <Paper
          variant="outlined"
          sx={{
            p: 1.75,
            borderRadius: 2.5,
            cursor: 'pointer',
            '&:hover': { borderColor: 'primary.main' }
          }}
          onClick={() => onNavigateTab?.('comments')}
        >
          <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
              Cevaplanmamış Yorum
            </Typography>
            <ChatBubbleOutlineIcon fontSize="small" sx={{ color: unansweredCount > 0 ? 'warning.main' : 'text.secondary' }} />
          </Stack>
          <Typography variant="h5" sx={{ mt: 0.5, fontWeight: 700, color: unansweredCount > 0 ? 'warning.main' : 'text.primary' }}>
            {unansweredCount === undefined || unansweredCount === null ? '—' : unansweredCount}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {commentsData?.summary?.total !== undefined ? `Toplam ${commentsData.summary.total} yorum` : 'Yorum kutusunu aç'}
          </Typography>
        </Paper>

        <Paper
          variant="outlined"
          sx={{
            p: 1.75,
            borderRadius: 2.5,
            cursor: 'pointer',
            '&:hover': { borderColor: 'primary.main' }
          }}
          onClick={() => onNavigateTab?.('ads')}
        >
          <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
              Meta Ads Harcama / Bakiye
            </Typography>
            <PaidOutlinedIcon fontSize="small" sx={{ color: 'primary.main' }} />
          </Stack>
          <Typography variant="h5" sx={{ mt: 0.5, fontWeight: 700 }}>
            {formatUsd(metaSpend)}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Kalan Bakiye: {formatUsd(metaBalance)}
          </Typography>
        </Paper>

        <Paper variant="outlined" sx={{ p: 1.75, borderRadius: 2.5 }}>
          <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
              API Sağlık &amp; Katalog
            </Typography>
            <HealthAndSafetyOutlinedIcon fontSize="small" sx={{ color: 'success.main' }} />
          </Stack>
          <Typography variant="h5" sx={{ mt: 0.5, fontWeight: 700 }}>
            {graphVersion}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {formatSunsetTr(graphSunset)} · {qaPassCount}/{catalog.length || 18} QA onaylı
          </Typography>
        </Paper>
      </Box>

      {/* Daily Real-Human Video Coach & Suggestions */}
      <HumanContentCoachCard
        humanCoach={hubData?.human_coach}
        socialPosts={socialPosts}
        onOpenDraft={onOpenDraft}
      />

      {/* GA4 + Google Search Console Live Web & Game Analytics */}
      {(ga4?.configured || gsc?.configured) && (
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: 3 }}>
          <Stack spacing={2}>
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              spacing={1}
              sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'center' }, flexWrap: 'wrap' }}
            >
              <Box>
                <Typography variant="overline" color="primary" sx={{ fontWeight: 800 }}>
                  Google Analytics 4 &amp; Search Console
                </Typography>
                <Typography variant="h6">
                  Canlı Site, Oyun Hunisi &amp; Organik Arama ({ga4?.measurement_id || 'G-0SJPHFD1Z8'})
                </Typography>
              </Box>
              <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
                {ga4?.ok && ga4?.realtime_active_users !== null && ga4?.realtime_active_users !== undefined && (
                  <Chip
                    size="small"
                    color={ga4.realtime_active_users > 0 ? 'success' : 'default'}
                    icon={<InsightsOutlinedIcon fontSize="small" />}
                    label={`Şu an canlı: ${ga4.realtime_active_users} kişi`}
                  />
                )}
                {ga4?.property_id && (
                  <Chip size="small" variant="outlined" label={`GA4 #${ga4.property_id}`} />
                )}
                {gsc?.site_url && (
                  <Chip
                    size="small"
                    variant="outlined"
                    icon={<SearchOutlinedIcon fontSize="small" />}
                    label={gsc.site_url.replace(/^sc-domain:/, '')}
                  />
                )}
              </Stack>
            </Stack>

            {ga4?.error && (
              <Alert
                severity="warning"
                variant="outlined"
                action={
                  onNavigateTab && (
                    <Button size="small" color="inherit" onClick={() => onNavigateTab('channels')}>
                      Kanallara Git
                    </Button>
                  )
                }
              >
                GA4: {ga4.error}
              </Alert>
            )}

            {ga4?.ok && ga4?.summary && (
              <>
                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: {
                      xs: 'repeat(2, minmax(0, 1fr))',
                      sm: 'repeat(3, minmax(0, 1fr))',
                      lg: 'repeat(5, minmax(0, 1fr))'
                    },
                    gap: 1.25
                  }}
                >
                  <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
                    <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                      14g Aktif Kullanıcı
                    </Typography>
                    <Typography variant="h5" sx={{ mt: 0.25, fontWeight: 700 }}>
                      {formatCompactNumber(ga4.summary.active_users)}
                    </Typography>
                  </Paper>
                  <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
                    <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                      14g Oturum
                    </Typography>
                    <Typography variant="h5" sx={{ mt: 0.25, fontWeight: 700 }}>
                      {formatCompactNumber(ga4.summary.sessions)}
                    </Typography>
                  </Paper>
                  <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
                    <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                      14g Görüntüleme
                    </Typography>
                    <Typography variant="h5" sx={{ mt: 0.25, fontWeight: 700 }}>
                      {formatCompactNumber(ga4.summary.page_views)}
                    </Typography>
                  </Paper>
                  <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
                    <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                      Key Events (Dönüşüm)
                    </Typography>
                    <Typography variant="h5" sx={{ mt: 0.25, fontWeight: 700, color: 'success.main' }}>
                      {formatCompactNumber(ga4.summary.key_events)}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Toplam {formatCompactNumber(ga4.summary.event_count)} olay
                    </Typography>
                  </Paper>
                  <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
                    <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                      Google Arama (28g)
                    </Typography>
                    <Typography variant="h5" sx={{ mt: 0.25, fontWeight: 700 }}>
                      {gsc?.ok && gsc?.summary
                        ? `${formatCompactNumber(gsc.summary.clicks)} / ${formatCompactNumber(gsc.summary.impressions)}`
                        : '—'}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {gsc?.ok && gsc?.summary
                        ? `Tıklama / Gösterim · CTR %${gsc.summary.ctr}`
                        : gsc?.error || 'Search Console verisi bekleniyor'}
                    </Typography>
                  </Paper>
                </Box>

                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr', lg: '3fr 2fr' },
                    gap: 2
                  }}
                >
                  <Box>
                    <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 750 }}>
                      GA4 14 Günlük Kullanıcı &amp; Görüntüleme Trendi
                    </Typography>
                    {ga4DailySeries.length === 0 ? (
                      <Typography variant="body2" color="text.secondary">
                        Son 14 güne ait GA4 günlük verisi henüz oluşmadı.
                      </Typography>
                    ) : (
                      <Box sx={{ width: '100%', height: 220, minWidth: 0 }}>
                        {chartsReady !== false ? (
                          <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={220}>
                            <ComposedChart data={ga4DailySeries} margin={{ top: 6, right: 12, left: 0, bottom: 0 }}>
                              <CartesianGrid strokeDasharray="3 3" stroke="var(--mui-palette-divider)" />
                              <XAxis dataKey="label" stroke="var(--mui-palette-text-secondary)" fontSize={12} />
                              <YAxis stroke="var(--mui-palette-text-secondary)" fontSize={12} />
                              <RechartsTooltip contentStyle={TOOLTIP_STYLE} />
                              <Legend wrapperStyle={{ fontSize: 12 }} />
                              <Area
                                type="monotone"
                                dataKey="page_views"
                                name="Görüntüleme"
                                fill="rgba(243, 188, 116, 0.22)"
                                stroke="#f3bc74"
                                strokeWidth={2}
                              />
                              <Bar dataKey="sessions" name="Oturum" fill="#78ad52" radius={[4, 4, 0, 0]} />
                              <Line type="monotone" dataKey="active_users" name="Aktif Kullanıcı" stroke="#d97d38" strokeWidth={2} />
                            </ComposedChart>
                          </ResponsiveContainer>
                        ) : (
                          <Box sx={{ width: '100%', height: 220 }} />
                        )}
                      </Box>
                    )}
                  </Box>

                  <Stack spacing={1.5}>
                    <Box>
                      <Typography variant="subtitle2" sx={{ mb: 0.75, fontWeight: 750 }}>
                        Pinset Site &amp; Oyun Dönüşüm Hunisi (14g)
                      </Typography>
                      <Stack spacing={0.6} divider={<Divider flexItem />}>
                        {ga4Funnel.map((ev) => (
                          <Stack key={ev.event_name} direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
                            <Typography variant="body2" sx={{ fontWeight: 600 }}>
                              {ev.label}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              {formatCompactNumber(ev.count)} olay · {formatCompactNumber(ev.users)} kişi
                            </Typography>
                          </Stack>
                        ))}
                      </Stack>
                    </Box>

                    {ga4Channels.length > 0 && (
                      <Box>
                        <Typography variant="subtitle2" sx={{ mb: 0.75, fontWeight: 750 }}>
                          Trafik Kanalları (14g)
                        </Typography>
                        <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: 'wrap' }}>
                          {ga4Channels.map((ch) => (
                            <Chip
                              key={ch.channel}
                              size="small"
                              variant="outlined"
                              label={`${ch.channel}: ${ch.sessions} oturum`}
                            />
                          ))}
                        </Stack>
                      </Box>
                    )}

                    {gscQueries.length > 0 && (
                      <Box>
                        <Typography variant="subtitle2" sx={{ mb: 0.75, fontWeight: 750 }}>
                          Google Arama Sorguları (28g)
                        </Typography>
                        <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: 'wrap' }}>
                          {gscQueries.map((q) => (
                            <Chip
                              key={q.query}
                              size="small"
                              variant="outlined"
                              color="primary"
                              label={`${q.query} (${q.clicks}/${q.impressions})`}
                            />
                          ))}
                        </Stack>
                      </Box>
                    )}
                  </Stack>
                </Box>
              </>
            )}
          </Stack>
        </Paper>
      )}

      {/* Charts Grid */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', lg: 'repeat(2, minmax(0, 1fr))' },
          gap: 2
        }}
      >
        {/* Chart 1: Channel Comparison Bar Chart */}
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: 3 }}>
          <Typography variant="overline" color="primary" sx={{ fontWeight: 800 }}>
            Organik Performans
          </Typography>
          <Typography variant="h6" sx={{ mb: 1.5 }}>
            Kanal Karşılaştırması (Instagram vs YouTube)
          </Typography>
          {!hasChannelData ? (
            <Box sx={{ height: 260, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Typography variant="body2" color="text.secondary">
                Henüz karşılaştırılabilir kanal metriği yok.
              </Typography>
            </Box>
          ) : (
            <Box sx={{ width: '100%', height: 260, minWidth: 0 }}>
              {chartsReady !== false ? (
                <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={260}>
                  <BarChart data={channelComparison} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--mui-palette-divider)" />
                    <XAxis dataKey="channel" stroke="var(--mui-palette-text-secondary)" fontSize={12} />
                    <YAxis stroke="var(--mui-palette-text-secondary)" fontSize={12} />
                    <RechartsTooltip contentStyle={TOOLTIP_STYLE} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="views" name="İzlenme" fill="#f3bc74" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="likes" name="Beğeni" fill="#78ad52" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="comments" name="Yorum" fill="#d97d38" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <Box sx={{ width: '100%', height: 260 }} />
              )}
            </Box>
          )}
        </Paper>

        {/* Chart 2: Meta Ads 14d Composed Chart */}
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: 3 }}>
          <Typography variant="overline" color="primary" sx={{ fontWeight: 800 }}>
            Ücretli Büyüme
          </Typography>
          <Typography variant="h6" sx={{ mb: 1.5 }}>
            Meta Ads 14 Günlük Harcama &amp; Etkileşim
          </Typography>
          {adsDailySeries.length === 0 ? (
            <Box sx={{ height: 260, display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', px: 2 }}>
              <Typography variant="body2" color="text.secondary">
                Son 14 güne ait Meta Ads günlük verisi henüz bulunamadı. Reklam hesabı bağlandığında otomatik dolar.
              </Typography>
            </Box>
          ) : (
            <Box sx={{ width: '100%', height: 260, minWidth: 0 }}>
              {chartsReady !== false ? (
                <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={260}>
                  <ComposedChart data={adsDailySeries} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--mui-palette-divider)" />
                    <XAxis dataKey="label" stroke="var(--mui-palette-text-secondary)" fontSize={12} />
                    <YAxis yAxisId="left" stroke="var(--mui-palette-text-secondary)" fontSize={12} tickFormatter={(v) => `$${v}`} />
                    <YAxis yAxisId="right" orientation="right" stroke="var(--mui-palette-text-secondary)" fontSize={12} />
                    <RechartsTooltip contentStyle={TOOLTIP_STYLE} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Area
                      yAxisId="left"
                      type="monotone"
                      dataKey="spend"
                      name="Harcama ($)"
                      fill="rgba(243, 188, 116, 0.25)"
                      stroke="#f3bc74"
                      strokeWidth={2}
                    />
                    <Bar yAxisId="right" dataKey="clicks" name="Tıklama" fill="#78ad52" radius={[4, 4, 0, 0]} />
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="video_views"
                      name="Video İzlenme"
                      stroke="#d97d38"
                      strokeWidth={2}
                      dot={false}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              ) : (
                <Box sx={{ width: '100%', height: 260 }} />
              )}
            </Box>
          )}
        </Paper>
      </Box>

      {/* Chart 3: Game Downloads 7d + Top Campaigns */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', lg: '2fr 1fr' },
          gap: 2
        }}
      >
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: 3 }}>
          <Typography variant="overline" color="primary" sx={{ fontWeight: 800 }}>
            Oyun Hunisi
          </Typography>
          <Typography variant="h6" sx={{ mb: 1.5 }}>
            7 Günlük Oyun İndirme &amp; Oynama
          </Typography>
          {gameDownloadsSeries.length === 0 ? (
            <Box sx={{ height: 240, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Typography variant="body2" color="text.secondary">
                Son 7 güne ait oyun indirme/oynama kaydı henüz yok.
              </Typography>
            </Box>
          ) : (
            <Box sx={{ width: '100%', height: 240, minWidth: 0 }}>
              {chartsReady !== false ? (
                <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={240}>
                  <LineChart data={gameDownloadsSeries} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--mui-palette-divider)" />
                    <XAxis dataKey="label" stroke="var(--mui-palette-text-secondary)" fontSize={12} />
                    <YAxis stroke="var(--mui-palette-text-secondary)" fontSize={12} />
                    <RechartsTooltip contentStyle={TOOLTIP_STYLE} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Line type="monotone" dataKey="starts" name="Başlangıç" stroke="#f3bc74" strokeWidth={2} />
                    <Line type="monotone" dataKey="complete" name="Tamamlanan" stroke="#78ad52" strokeWidth={2} />
                    <Line type="monotone" dataKey="played" name="Oynanan" stroke="#d97d38" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <Box sx={{ width: '100%', height: 240 }} />
              )}
            </Box>
          )}
        </Paper>

        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: 3 }}>
          <Typography variant="overline" color="primary" sx={{ fontWeight: 800 }}>
            Kampanya Trafiği
          </Typography>
          <Typography variant="h6" sx={{ mb: 1.5 }}>
            Öne Çıkan UTM Kaynakları (7g)
          </Typography>
          {topCampaigns.length === 0 ? (
            <Typography variant="body2" color="text.secondary">
              Henüz UTM kampanya açılış kaydı yok.
            </Typography>
          ) : (
            <Stack spacing={1} divider={<Divider flexItem />}>
              {topCampaigns.map((c, idx) => (
                <Stack key={`${c.source}-${c.campaign}-${idx}`} direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
                  <Box sx={{ minWidth: 0 }}>
                    <Typography variant="body2" noWrap sx={{ fontWeight: 700 }}>
                      {c.campaign || c.source || 'site'}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {c.source || '—'} · {c.medium || '—'}
                    </Typography>
                  </Box>
                  <Chip size="small" variant="outlined" color="primary" label={`${c.launches} açılış`} />
                </Stack>
              ))}
            </Stack>
          )}
        </Paper>
      </Box>

      {/* Optimization & System Health Checklist */}
      <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: 3 }}>
        <Typography variant="overline" color="primary" sx={{ fontWeight: 800 }}>
          Aksiyonlar
        </Typography>
        <Typography variant="h6" sx={{ mb: 1.5 }}>
          Optimizasyon &amp; Sistem Sağlık Kontrol Listesi
        </Typography>
        {optimizationChecks.length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            Kontrol listesi yükleniyor veya henüz raporlanmadı.
          </Typography>
        ) : (
          <Stack spacing={1.25}>
            {optimizationChecks.map((check) => {
              const meta = getSeverityMeta(check.severity)
              const destTab = normalizeTargetTab(check.action_tab || check.target_tab)
              const targetLabel = TAB_LABELS[destTab] || destTab
              return (
                <Paper key={check.id || check.title} variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
                  <Stack
                    direction={{ xs: 'column', sm: 'row' }}
                    spacing={1.25}
                    sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'center' } }}
                  >
                    <Stack direction="row" spacing={1.25} sx={{ alignItems: 'flex-start', minWidth: 0 }}>
                      <Box sx={{ pt: 0.25 }}>{meta.icon}</Box>
                      <Box sx={{ minWidth: 0 }}>
                        <Typography variant="subtitle2" sx={{ fontWeight: 750 }}>
                          {check.title}
                        </Typography>
                        {check.detail && (
                          <Typography variant="body2" color="text.secondary">
                            {check.detail}
                          </Typography>
                        )}
                      </Box>
                    </Stack>
                    {destTab && onNavigateTab && (
                      <Button
                        size="small"
                        variant="outlined"
                        color={meta.color}
                        endIcon={<ArrowForwardIcon fontSize="small" />}
                        onClick={() => onNavigateTab(destTab)}
                      >
                        {targetLabel}
                      </Button>
                    )}
                  </Stack>
                </Paper>
              )
            })}
          </Stack>
        )}
      </Paper>
    </Stack>
  )
}

import { useEffect, useMemo, useState } from 'react'
import {
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Divider,
  Drawer,
  IconButton,
  InputAdornment,
  Link,
  Paper,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
  useMediaQuery,
  useTheme
} from '@mui/material'
import SearchIcon from '@mui/icons-material/Search'
import CloseIcon from '@mui/icons-material/Close'
import RefreshIcon from '@mui/icons-material/Refresh'
import ReplyIcon from '@mui/icons-material/Reply'
import VisibilityOffOutlinedIcon from '@mui/icons-material/VisibilityOffOutlined'
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined'
import InstagramIcon from '@mui/icons-material/Instagram'
import SmartDisplayOutlinedIcon from '@mui/icons-material/SmartDisplayOutlined'
import ForumOutlinedIcon from '@mui/icons-material/ForumOutlined'
import OpenInNewIcon from '@mui/icons-material/OpenInNew'
import SendRoundedIcon from '@mui/icons-material/SendRounded'
import QuickreplyOutlinedIcon from '@mui/icons-material/QuickreplyOutlined'
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutlined'
import MarkChatUnreadOutlinedIcon from '@mui/icons-material/MarkChatUnreadOutlined'
import ThumbUpOffAltIcon from '@mui/icons-material/ThumbUpOffAlt'
import FilterListOffIcon from '@mui/icons-material/FilterListOff'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import ExpandLessIcon from '@mui/icons-material/ExpandLess'
import { hideIgComment, replyComment } from '../api'
import { formatTrtDateTime, isSafeHttps } from '../constants'

function getCommentKey(comment) {
  return `${comment.platform}:${comment.comment_id ?? comment.id}`
}

function getCommentRawId(comment) {
  const raw = String(comment.comment_id ?? comment.id ?? '')
  return raw.replace(/^(ig|yt):/, '')
}

function getAuthorInitial(author) {
  const clean = String(author || '').replace(/^@+/, '').trim()
  return clean ? clean.charAt(0).toUpperCase() : '?'
}

function isCommentUnanswered(comment) {
  return !comment.replied_by_owner && !comment.hidden
}

function isOwnerReply(reply, platform) {
  if (reply?.author_is_owner) return true
  const norm = String(reply?.author || '').replace(/^@+/, '').toLowerCase().replace(/\s+/g, ' ').trim()
  if (!norm) return false
  if (platform === 'instagram') return norm === 'pinset.mantar'
  return norm === 'pinset mantar'
}

function groupCommentsByContent(list) {
  const groups = new Map()
  for (const comment of list) {
    const mediaKey = String(comment.media_id || comment.media_title || 'genel').trim()
    const key = `${comment.platform}::${mediaKey}`
    if (!groups.has(key)) {
      groups.set(key, {
        key,
        platform: comment.platform,
        media_id: comment.media_id || '',
        media_title:
          comment.media_title ||
          (comment.platform === 'instagram' ? 'Instagram Paylaşımı' : 'YouTube Videosu'),
        media_url: comment.media_url || '',
        comments: [],
        unansweredCount: 0
      })
    }
    const group = groups.get(key)
    group.comments.push(comment)
    if (isCommentUnanswered(comment)) group.unansweredCount += 1
    if (!group.media_url && comment.media_url) group.media_url = comment.media_url
  }
  return Array.from(groups.values())
}

function renderStatusChip(comment) {
  if (comment.hidden) {
    return (
      <Chip
        size="small"
        color="warning"
        variant="filled"
        icon={<VisibilityOffOutlinedIcon sx={{ fontSize: 14 }} />}
        label="Gizli"
        sx={{ height: 24, fontSize: '0.73rem' }}
      />
    )
  }
  if (comment.replied_by_owner) {
    return (
      <Chip
        size="small"
        color="success"
        variant="outlined"
        icon={<CheckCircleOutlineIcon sx={{ fontSize: 14 }} />}
        label="Yanıtlandı"
        sx={{ height: 24, fontSize: '0.73rem' }}
      />
    )
  }
  return (
    <Chip
      size="small"
      color="warning"
      variant="outlined"
      icon={<MarkChatUnreadOutlinedIcon sx={{ fontSize: 14 }} />}
      label="Yanıt Bekliyor"
      sx={{ height: 24, fontSize: '0.73rem', fontWeight: 750 }}
    />
  )
}

export default function CommentsInboxTab({
  data,
  loading = false,
  error = '',
  isOwner = false,
  onRefresh,
  onNotify
}) {
  const theme = useTheme()
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'))

  const [platformTab, setPlatformTab] = useState('all')
  const [unansweredOnly, setUnansweredOnly] = useState(false)
  const [hiddenOnly, setHiddenOnly] = useState(false)
  const [searchText, setSearchText] = useState('')
  const [replyTarget, setReplyTarget] = useState(null)
  const [replyText, setReplyText] = useState('')
  const [hideTarget, setHideTarget] = useState(null)
  const [expandedThreads, setExpandedThreads] = useState({})
  const [busyKey, setBusyKey] = useState(null)

  const comments = useMemo(
    () => (Array.isArray(data?.comments) ? data.comments : []),
    [data?.comments]
  )
  const summary = data?.summary || {}
  const warnings = Array.isArray(data?.warnings) ? data.warnings : []
  const cannedReplies = Array.isArray(data?.canned_replies) ? data.canned_replies : []
  const effectiveOwner = Boolean(isOwner || data?.owner)

  const stats = useMemo(() => {
    let igCount = 0
    let igUnanswered = 0
    let igHidden = 0
    let ytCount = 0
    let ytUnanswered = 0
    for (const c of comments) {
      if (c.platform === 'instagram') {
        igCount += 1
        if (c.hidden) igHidden += 1
        else if (!c.replied_by_owner) igUnanswered += 1
      } else if (c.platform === 'youtube') {
        ytCount += 1
        if (!c.replied_by_owner && !c.hidden) ytUnanswered += 1
      }
    }
    const allTotal = summary.total ?? comments.length
    const allUnanswered = summary.unreplied ?? summary.unanswered ?? igUnanswered + ytUnanswered
    return {
      instagram: {
        total: summary.instagram_count ?? summary.instagram ?? igCount,
        unanswered: igUnanswered,
        hidden: igHidden
      },
      youtube: {
        total: summary.youtube_count ?? summary.youtube ?? ytCount,
        unanswered: ytUnanswered,
        hidden: 0
      },
      all: {
        total: allTotal,
        unanswered: allUnanswered,
        hidden: igHidden
      }
    }
  }, [comments, summary])

  // Keep replyTarget synced with fresh comment data if refreshed while drawer is open
  useEffect(() => {
    if (!replyTarget) return
    const targetKey = getCommentKey(replyTarget)
    const fresh = comments.find((c) => getCommentKey(c) === targetKey)
    if (fresh && fresh !== replyTarget) {
      setReplyTarget(fresh)
    }
  }, [comments, replyTarget])

  const filtered = useMemo(() => {
    const q = searchText.trim().toLowerCase()
    return comments.filter((c) => {
      if (platformTab === 'instagram' && c.platform !== 'instagram') return false
      if (platformTab === 'youtube' && c.platform !== 'youtube') return false
      if (unansweredOnly && !isCommentUnanswered(c)) return false
      if (hiddenOnly && !c.hidden) return false
      if (q) {
        const replyHay = Array.isArray(c.replies)
          ? c.replies.map((r) => `${r.author || ''} ${r.text || ''}`).join(' ')
          : ''
        const hay = [c.author, c.text, c.media_title, c.platform, replyHay]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [comments, platformTab, unansweredOnly, hiddenOnly, searchText])

  const contentGroups = useMemo(() => groupCommentsByContent(filtered), [filtered])

  const activeStats = stats[platformTab] || stats.all
  const hasActiveFilters = unansweredOnly || hiddenOnly || Boolean(searchText.trim())

  const handleOpenReplyDrawer = (comment) => {
    setReplyTarget(comment)
    setReplyText('')
  }

  const handleCloseReplyDrawer = () => {
    if (replyTarget && busyKey === getCommentKey(replyTarget)) return
    setReplyTarget(null)
    setReplyText('')
  }

  const handleSendReply = async () => {
    if (!replyTarget) return
    const text = replyText.trim()
    if (!text) {
      onNotify?.('Yanıt metni boş olamaz.', 'warning')
      return
    }
    const key = getCommentKey(replyTarget)
    setBusyKey(key)
    try {
      await replyComment({
        platform: replyTarget.platform,
        comment_id: getCommentRawId(replyTarget),
        text
      })
      setReplyTarget(null)
      setReplyText('')
      onNotify?.('Yanıt gönderildi.', 'success')
      await onRefresh?.()
    } catch (e) {
      onNotify?.(e.message || 'Yanıt gönderilemedi.', 'error')
    } finally {
      setBusyKey(null)
    }
  }

  const handleConfirmToggleHide = async () => {
    if (!hideTarget) return
    const comment = hideTarget
    const key = getCommentKey(comment)
    setBusyKey(key)
    try {
      const nextHide = !comment.hidden
      await hideIgComment({
        comment_id: getCommentRawId(comment),
        hide: nextHide
      })
      setHideTarget(null)
      if (replyTarget && getCommentKey(replyTarget) === key && nextHide) {
        setReplyTarget(null)
        setReplyText('')
      }
      onNotify?.(
        nextHide ? 'Instagram yorumu gizlendi.' : 'Instagram yorumu tekrar görünür yapıldı.',
        'success'
      )
      await onRefresh?.()
    } catch (e) {
      onNotify?.(e.message || 'Gizleme durumu güncellenemedi.', 'error')
    } finally {
      setBusyKey(null)
    }
  }

  const clearFilters = () => {
    setUnansweredOnly(false)
    setHiddenOnly(false)
    setSearchText('')
  }

  const platformTabs = [
    {
      value: 'instagram',
      label: 'Instagram',
      icon: <InstagramIcon sx={{ fontSize: 18 }} />,
      total: stats.instagram.total,
      unanswered: stats.instagram.unanswered
    },
    {
      value: 'youtube',
      label: 'YouTube',
      icon: <SmartDisplayOutlinedIcon sx={{ fontSize: 18 }} />,
      total: stats.youtube.total,
      unanswered: stats.youtube.unanswered
    },
    {
      value: 'all',
      label: 'Tümü',
      icon: <ForumOutlinedIcon sx={{ fontSize: 18 }} />,
      total: stats.all.total,
      unanswered: stats.all.unanswered
    }
  ]

  const replyTargetKey = replyTarget ? getCommentKey(replyTarget) : ''
  const replyBusy = Boolean(replyTarget && busyKey === replyTargetKey)
  const hideBusy = Boolean(hideTarget && busyKey === getCommentKey(hideTarget))

  return (
    <Stack spacing={2} sx={{ minWidth: 0, width: '100%' }}>
      {/* Clean Header */}
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1.25}
        sx={{
          justifyContent: 'space-between',
          alignItems: { xs: 'stretch', sm: 'center' }
        }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="overline" color="primary" sx={{ fontWeight: 800, display: 'block', lineHeight: 1.3 }}>
            Yorum Yönetimi · Instagram &amp; YouTube
          </Typography>
          <Typography variant="h6" sx={{ overflowWrap: 'break-word' }}>
            {stats.all.total} Yorum · {stats.all.unanswered} Yanıt Bekliyor
          </Typography>
        </Box>
        <Button
          variant="outlined"
          disabled={loading}
          startIcon={loading ? <CircularProgress size={16} color="inherit" /> : <RefreshIcon />}
          onClick={onRefresh}
          sx={{
            minHeight: 44,
            alignSelf: { xs: 'stretch', sm: 'auto' },
            flexShrink: 0
          }}
        >
          Yorumları Yenile
        </Button>
      </Stack>

      {error && (
        <Alert severity="error" variant="outlined">
          {error}
        </Alert>
      )}

      {warnings.map((w, idx) => (
        <Alert key={idx} severity="warning" variant="outlined">
          {typeof w === 'string'
            ? w
            : `${w.platform ? `${w.platform.toUpperCase()}: ` : ''}${w.message || w.code || 'Uyarı'}`}
        </Alert>
      ))}

      {/* Sticky Platform Tabs & Compact Filter Bar */}
      <Paper
        variant="outlined"
        sx={{
          position: 'sticky',
          top: { xs: 65, sm: 69 },
          zIndex: 20,
          bgcolor: 'background.paper',
          borderRadius: 2.5,
          boxShadow: '0 6px 20px rgba(0, 0, 0, 0.16)',
          overflow: 'hidden'
        }}
      >
        <Tabs
          value={platformTab}
          onChange={(_, nextVal) => {
            setPlatformTab(nextVal)
            if (nextVal === 'youtube') setHiddenOnly(false)
          }}
          variant={isMobile ? 'fullWidth' : 'standard'}
          aria-label="Yorum platform sekmeleri"
          sx={{
            borderBottom: 1,
            borderColor: 'divider',
            minHeight: 52,
            '& .MuiTab-root': {
              minHeight: 52,
              minWidth: 0,
              px: { xs: 0.75, sm: 2 },
              py: 0.75
            }
          }}
        >
          {platformTabs.map((tab) => (
            <Tab
              key={tab.value}
              value={tab.value}
              label={
                <Stack
                  direction={{ xs: 'column', sm: 'row' }}
                  spacing={{ xs: 0.35, sm: 0.85 }}
                  sx={{ alignItems: 'center', justifyContent: 'center', minWidth: 0 }}
                >
                  <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
                    {tab.icon}
                    <Box
                      component="span"
                      sx={{
                        fontSize: { xs: '0.8rem', sm: '0.88rem' },
                        fontWeight: 750,
                        lineHeight: 1.15
                      }}
                    >
                      {tab.label}
                    </Box>
                  </Stack>
                  <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
                    <Box
                      component="span"
                      aria-label={`${tab.total} toplam yorum`}
                      sx={{
                        px: 0.75,
                        py: 0.1,
                        borderRadius: 99,
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        lineHeight: 1.4,
                        bgcolor: 'action.selected',
                        color: 'text.primary'
                      }}
                    >
                      {tab.total}
                    </Box>
                    {tab.unanswered > 0 && (
                      <Box
                        component="span"
                        aria-label={`${tab.unanswered} yanıt bekliyor`}
                        sx={{
                          px: 0.75,
                          py: 0.1,
                          borderRadius: 99,
                          fontSize: '0.7rem',
                          fontWeight: 800,
                          lineHeight: 1.4,
                          bgcolor: 'warning.main',
                          color: 'warning.contrastText'
                        }}
                      >
                        {isMobile ? tab.unanswered : `${tab.unanswered} yeni`}
                      </Box>
                    )}
                  </Stack>
                </Stack>
              }
            />
          ))}
        </Tabs>

        {/* Compact Filter + Search Strip */}
        <Box sx={{ px: { xs: 1.25, sm: 1.75 }, py: 1.1 }}>
          <Stack
            direction="row"
            spacing={1}
            sx={{ alignItems: 'center', width: '100%', minWidth: 0 }}
          >
            <Button
              variant={unansweredOnly ? 'contained' : 'outlined'}
              color={unansweredOnly ? 'warning' : 'inherit'}
              aria-pressed={unansweredOnly}
              startIcon={<MarkChatUnreadOutlinedIcon fontSize="small" />}
              onClick={() => {
                setUnansweredOnly((prev) => {
                  const next = !prev
                  if (next) setHiddenOnly(false)
                  return next
                })
              }}
              sx={{
                minHeight: 44,
                px: { xs: 1.25, sm: 1.75 },
                flexShrink: 0,
                borderColor: unansweredOnly ? undefined : 'divider',
                fontSize: { xs: '0.78rem', sm: '0.84rem' }
              }}
            >
              {isMobile
                ? `Bekleyen (${activeStats.unanswered})`
                : `Yanıt Bekleyenler (${activeStats.unanswered})`}
            </Button>

            <TextField
              size="small"
              fullWidth
              placeholder={isMobile ? 'Yorum veya kişi ara...' : 'Yorum, kullanıcı veya video başlığı ara...'}
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              sx={{
                minWidth: 0,
                flex: 1,
                '& .MuiInputBase-root': {
                  minHeight: 44
                }
              }}
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon fontSize="small" />
                    </InputAdornment>
                  ),
                  endAdornment: searchText ? (
                    <InputAdornment position="end">
                      <IconButton
                        size="small"
                        aria-label="Aramayı temizle"
                        onClick={() => setSearchText('')}
                        sx={{ minWidth: 36, minHeight: 36 }}
                      >
                        <CloseIcon fontSize="small" />
                      </IconButton>
                    </InputAdornment>
                  ) : null
                }
              }}
            />
          </Stack>

          {(activeStats.hidden > 0 || hasActiveFilters) && (
            <Stack
              direction="row"
              spacing={1}
              useFlexGap
              sx={{
                mt: 0.9,
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap'
              }}
            >
              <Stack direction="row" spacing={0.75} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                {activeStats.hidden > 0 && (
                  <Chip
                    clickable
                    size="small"
                    color={hiddenOnly ? 'warning' : 'default'}
                    variant={hiddenOnly ? 'filled' : 'outlined'}
                    icon={<VisibilityOffOutlinedIcon sx={{ fontSize: 15 }} />}
                    label={`Gizli (${activeStats.hidden})`}
                    onClick={() => {
                      setHiddenOnly((prev) => {
                        const next = !prev
                        if (next) setUnansweredOnly(false)
                        return next
                      })
                    }}
                    sx={{ minHeight: 34, px: 0.5 }}
                  />
                )}
                <Typography variant="caption" color="text.secondary">
                  {contentGroups.length} içerikte {filtered.length} yorum
                </Typography>
              </Stack>

              {hasActiveFilters && (
                <Button
                  size="small"
                  color="inherit"
                  startIcon={<FilterListOffIcon fontSize="small" />}
                  onClick={clearFilters}
                  sx={{ minHeight: 36, fontSize: '0.78rem' }}
                >
                  Filtreyi Sıfırla
                </Button>
              )}
            </Stack>
          )}
        </Box>
      </Paper>

      {/* Content-Grouped Comments Feed */}
      {loading && comments.length === 0 ? (
        <Paper variant="outlined" sx={{ p: 4, borderRadius: 2.5, textAlign: 'center' }}>
          <CircularProgress size={28} />
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
            Instagram ve YouTube yorumları yükleniyor...
          </Typography>
        </Paper>
      ) : contentGroups.length === 0 ? (
        <Paper variant="outlined" sx={{ p: { xs: 3, sm: 4 }, borderRadius: 2.5, textAlign: 'center' }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 0.5 }}>
            {hasActiveFilters
              ? 'Bu filtreye uygun yorum bulunamadı'
              : platformTab === 'instagram'
                ? 'Henüz Instagram yorumu yok'
                : platformTab === 'youtube'
                  ? 'Henüz YouTube yorumu yok'
                  : 'Henüz görüntülenecek yorum yok'}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {hasActiveFilters
              ? 'Arama metnini veya yanıt filtresini temizleyerek diğer yorumları görebilirsiniz.'
              : 'Yeni yorumlar geldikçe burada içerik başlığı altında gruplanarak görünecek.'}
          </Typography>
          {hasActiveFilters && (
            <Button
              variant="outlined"
              startIcon={<FilterListOffIcon />}
              onClick={clearFilters}
              sx={{ mt: 2, minHeight: 44 }}
            >
              Filtreleri Temizle
            </Button>
          )}
        </Paper>
      ) : (
        <Stack spacing={2} sx={{ minWidth: 0 }}>
          {contentGroups.map((group) => {
            const isIgGroup = group.platform === 'instagram'
            return (
              <Paper
                key={group.key}
                variant="outlined"
                sx={{
                  borderRadius: 2.5,
                  overflow: 'hidden',
                  minWidth: 0
                }}
              >
                {/* Reel / Video Group Header */}
                <Stack
                  direction={{ xs: 'column', sm: 'row' }}
                  spacing={1}
                  sx={{
                    px: { xs: 1.5, sm: 2 },
                    py: 1.25,
                    bgcolor: 'action.hover',
                    borderBottom: 1,
                    borderColor: 'divider',
                    justifyContent: 'space-between',
                    alignItems: { xs: 'stretch', sm: 'center' }
                  }}
                >
                  <Stack spacing={0.5} sx={{ minWidth: 0, flex: 1 }}>
                    <Stack direction="row" spacing={0.75} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                      <Chip
                        size="small"
                        color={isIgGroup ? 'secondary' : 'error'}
                        variant="outlined"
                        icon={isIgGroup ? <InstagramIcon sx={{ fontSize: 15 }} /> : <SmartDisplayOutlinedIcon sx={{ fontSize: 15 }} />}
                        label={isIgGroup ? 'Instagram' : 'YouTube'}
                        sx={{ height: 24, fontSize: '0.73rem' }}
                      />
                      <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                        {group.comments.length} yorum
                      </Typography>
                      {group.unansweredCount > 0 && (
                        <Chip
                          size="small"
                          color="warning"
                          label={`${group.unansweredCount} yanıt bekliyor`}
                          sx={{ height: 22, fontSize: '0.7rem' }}
                        />
                      )}
                    </Stack>
                    <Typography
                      variant="subtitle2"
                      sx={{
                        fontWeight: 750,
                        lineHeight: 1.35,
                        overflowWrap: 'break-word'
                      }}
                    >
                      {group.media_title}
                    </Typography>
                  </Stack>

                  {isSafeHttps(group.media_url) && (
                    <Button
                      size="small"
                      variant="outlined"
                      component="a"
                      href={group.media_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      endIcon={<OpenInNewIcon fontSize="small" />}
                      sx={{
                        minHeight: 44,
                        flexShrink: 0,
                        alignSelf: { xs: 'stretch', sm: 'center' }
                      }}
                    >
                      {isIgGroup ? "Reel'i Aç" : 'Videoyu Aç'}
                    </Button>
                  )}
                </Stack>

                {/* Comment Rows inside this Content Group */}
                <Stack divider={<Divider flexItem />}>
                  {group.comments.map((comment) => {
                    const key = getCommentKey(comment)
                    const isIg = comment.platform === 'instagram'
                    const isBusy = busyKey === key
                    const isUnanswered = isCommentUnanswered(comment)
                    const replies = Array.isArray(comment.replies) ? comment.replies : []
                    const isExpanded = Boolean(expandedThreads[key])
                    const visibleReplies = isExpanded || replies.length <= 2 ? replies : replies.slice(-2)
                    const hiddenRepliesCount = replies.length - visibleReplies.length
                    const ts = comment.timestamp || comment.published_at
                    const canReply = comment.can_reply !== false && !(isIg && comment.hidden)
                    const canHide = effectiveOwner && isIg && comment.can_hide !== false && !comment.author_is_owner

                    return (
                      <Box
                        key={key}
                        sx={{
                          p: { xs: 1.5, sm: 2 },
                          borderLeft: '3px solid',
                          borderLeftColor: comment.hidden
                            ? 'warning.main'
                            : isUnanswered
                              ? 'primary.main'
                              : 'transparent',
                          opacity: comment.hidden ? 0.78 : 1,
                          minWidth: 0
                        }}
                      >
                        <Stack spacing={1.25} sx={{ minWidth: 0 }}>
                          {/* Author + Timestamp + Status Pill */}
                          <Stack
                            direction="row"
                            spacing={1.25}
                            sx={{ alignItems: 'flex-start', justifyContent: 'space-between', minWidth: 0 }}
                          >
                            <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', minWidth: 0, flex: 1 }}>
                              <Avatar
                                sx={{
                                  width: 36,
                                  height: 36,
                                  fontSize: '0.88rem',
                                  fontWeight: 800,
                                  flexShrink: 0,
                                  bgcolor: isIg ? 'secondary.dark' : 'error.dark',
                                  color: '#fff'
                                }}
                              >
                                {getAuthorInitial(comment.author)}
                              </Avatar>
                              <Box sx={{ minWidth: 0, flex: 1 }}>
                                <Stack direction="row" spacing={0.75} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                                  <Typography
                                    variant="subtitle2"
                                    sx={{ fontWeight: 750, overflowWrap: 'anywhere' }}
                                  >
                                    {comment.author || 'Anonim'}
                                  </Typography>
                                  {comment.author_is_owner && (
                                    <Chip size="small" color="primary" label="Pinset" sx={{ height: 20, fontSize: '0.68rem' }} />
                                  )}
                                </Stack>
                                <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap', mt: 0.15 }}>
                                  <Typography variant="caption" color="text.secondary">
                                    {formatTrtDateTime(ts) || '—'}
                                  </Typography>
                                  {Number(comment.like_count || 0) > 0 && (
                                    <Stack direction="row" spacing={0.35} sx={{ alignItems: 'center', color: 'text.secondary' }}>
                                      <ThumbUpOffAltIcon sx={{ fontSize: 13 }} />
                                      <Typography variant="caption" color="text.secondary">
                                        {comment.like_count}
                                      </Typography>
                                    </Stack>
                                  )}
                                </Stack>
                              </Box>
                            </Stack>

                            <Box sx={{ flexShrink: 0 }}>
                              {renderStatusChip(comment)}
                            </Box>
                          </Stack>

                          {/* Comment Body */}
                          <Typography
                            variant="body2"
                            sx={{
                              pl: { xs: 0, sm: 6 },
                              fontSize: '0.94rem',
                              lineHeight: 1.55,
                              whiteSpace: 'pre-wrap',
                              overflowWrap: 'break-word'
                            }}
                          >
                            {comment.text}
                          </Typography>

                          {/* Threaded Replies */}
                          {replies.length > 0 && (
                            <Stack
                              spacing={1}
                              sx={{
                                ml: { xs: 0.5, sm: 6 },
                                pl: 1.5,
                                py: 0.75,
                                pr: 1,
                                borderLeft: '2px solid',
                                borderColor: 'divider',
                                borderRadius: '0 8px 8px 0',
                                bgcolor: 'action.hover'
                              }}
                            >
                              {hiddenRepliesCount > 0 && (
                                <Button
                                  size="small"
                                  color="inherit"
                                  startIcon={<ExpandMoreIcon fontSize="small" />}
                                  onClick={() => setExpandedThreads((prev) => ({ ...prev, [key]: true }))}
                                  sx={{ alignSelf: 'flex-start', minHeight: 36, px: 1, fontSize: '0.76rem' }}
                                >
                                  Önceki {hiddenRepliesCount} yanıtı göster
                                </Button>
                              )}

                              {visibleReplies.map((rep) => {
                                const mine = isOwnerReply(rep, comment.platform)
                                return (
                                  <Box key={rep.id} sx={{ minWidth: 0 }}>
                                    <Stack direction="row" spacing={0.75} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                                      <Typography variant="caption" sx={{ fontWeight: 750 }}>
                                        {rep.author || (isIg ? '@pinset.mantar' : 'Pinset Mantar')}
                                      </Typography>
                                      {mine && (
                                        <Chip
                                          size="small"
                                          color="primary"
                                          variant="outlined"
                                          label="Pinset"
                                          sx={{ height: 18, fontSize: '0.68rem' }}
                                        />
                                      )}
                                      <Typography variant="caption" color="text.secondary">
                                        {formatTrtDateTime(rep.timestamp || rep.published_at)}
                                      </Typography>
                                    </Stack>
                                    <Typography
                                      variant="body2"
                                      color="text.secondary"
                                      sx={{
                                        mt: 0.25,
                                        whiteSpace: 'pre-wrap',
                                        overflowWrap: 'break-word'
                                      }}
                                    >
                                      {rep.text}
                                    </Typography>
                                  </Box>
                                )
                              })}

                              {isExpanded && replies.length > 2 && (
                                <Button
                                  size="small"
                                  color="inherit"
                                  startIcon={<ExpandLessIcon fontSize="small" />}
                                  onClick={() => setExpandedThreads((prev) => ({ ...prev, [key]: false }))}
                                  sx={{ alignSelf: 'flex-start', minHeight: 36, px: 1, fontSize: '0.76rem' }}
                                >
                                  Yanıtları daralt
                                </Button>
                              )}
                            </Stack>
                          )}

                          {/* Actions: Stacked full-width on Mobile, clean row on Desktop */}
                          <Stack
                            direction={{ xs: 'column', sm: 'row' }}
                            spacing={1}
                            sx={{
                              pl: { xs: 0, sm: 6 },
                              pt: 0.25,
                              alignItems: { xs: 'stretch', sm: 'center' }
                            }}
                          >
                            <Button
                              variant={isUnanswered ? 'contained' : 'outlined'}
                              disabled={isBusy || !canReply}
                              startIcon={<ReplyIcon />}
                              onClick={() => handleOpenReplyDrawer(comment)}
                              sx={{
                                minHeight: 44,
                                width: { xs: '100%', sm: 'auto' }
                              }}
                            >
                              {comment.replied_by_owner ? 'Tekrar Yanıtla' : 'Yanıtla'}
                            </Button>

                            {canHide && (
                              <Button
                                variant="outlined"
                                color={comment.hidden ? 'success' : 'warning'}
                                disabled={isBusy}
                                startIcon={
                                  isBusy ? (
                                    <CircularProgress size={16} color="inherit" />
                                  ) : comment.hidden ? (
                                    <VisibilityOutlinedIcon />
                                  ) : (
                                    <VisibilityOffOutlinedIcon />
                                  )
                                }
                                onClick={() => setHideTarget(comment)}
                                sx={{
                                  minHeight: 44,
                                  width: { xs: '100%', sm: 'auto' }
                                }}
                              >
                                {comment.hidden ? 'Tekrar Göster' : 'Yorumu Gizle'}
                              </Button>
                            )}

                            {isIg && comment.hidden && (
                              <Typography variant="caption" color="warning.main" sx={{ alignSelf: { xs: 'flex-start', sm: 'center' } }}>
                                Gizli Instagram yorumuna yanıt gönderilemez.
                              </Typography>
                            )}
                          </Stack>
                        </Stack>
                      </Box>
                    )
                  })}
                </Stack>
              </Paper>
            )
          })}
        </Stack>
      )}

      {/* Responsive Reply Drawer (Bottom Sheet on Mobile, Right Panel on Desktop) */}
      <Drawer
        anchor={isMobile ? 'bottom' : 'right'}
        open={Boolean(replyTarget)}
        onClose={handleCloseReplyDrawer}
        slotProps={{
          paper: {
            sx: isMobile
              ? {
                  width: '100%',
                  maxHeight: '88dvh',
                  borderTopLeftRadius: 16,
                  borderTopRightRadius: 16,
                  display: 'flex',
                  flexDirection: 'column',
                  bgcolor: 'background.default'
                }
              : {
                  width: { sm: 440, md: 480 },
                  maxWidth: '100vw',
                  display: 'flex',
                  flexDirection: 'column',
                  bgcolor: 'background.default'
                }
          }
        }}
      >
        {replyTarget && (
          <>
            {/* Drawer Header */}
            <Stack
              direction="row"
              spacing={1.25}
              sx={{
                px: 2,
                py: 1.5,
                borderBottom: 1,
                borderColor: 'divider',
                bgcolor: 'background.paper',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexShrink: 0
              }}
            >
              <Box sx={{ minWidth: 0 }}>
                <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', mb: 0.25 }}>
                  <Chip
                    size="small"
                    color={replyTarget.platform === 'instagram' ? 'secondary' : 'error'}
                    variant="outlined"
                    icon={
                      replyTarget.platform === 'instagram' ? (
                        <InstagramIcon sx={{ fontSize: 15 }} />
                      ) : (
                        <SmartDisplayOutlinedIcon sx={{ fontSize: 15 }} />
                      )
                    }
                    label={replyTarget.platform === 'instagram' ? 'Instagram' : 'YouTube'}
                    sx={{ height: 22, fontSize: '0.72rem' }}
                  />
                  {renderStatusChip(replyTarget)}
                </Stack>
                <Typography variant="h6" sx={{ fontSize: '1.1rem' }}>
                  Yorumu Yanıtla
                </Typography>
              </Box>
              <IconButton
                onClick={handleCloseReplyDrawer}
                disabled={replyBusy}
                aria-label="Kapat"
                title="Kapat (Esc)"
                sx={{ minWidth: 48, minHeight: 48 }}
              >
                <CloseIcon />
              </IconButton>
            </Stack>

            {/* Drawer Body */}
            <Box sx={{ flex: 1, overflowY: 'auto', p: 2 }}>
              <Stack spacing={2}>
                {/* Original Comment Context */}
                <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
                  <Stack spacing={0.75}>
                    <Stack direction="row" spacing={1} sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
                      <Typography variant="subtitle2" sx={{ fontWeight: 750 }}>
                        {replyTarget.author || 'Anonim'}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {formatTrtDateTime(replyTarget.timestamp || replyTarget.published_at) || '—'}
                      </Typography>
                    </Stack>
                    {replyTarget.media_title && (
                      <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                        <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: 'break-word' }}>
                          İçerik: <strong>{replyTarget.media_title}</strong>
                        </Typography>
                        {isSafeHttps(replyTarget.media_url) && (
                          <Link
                            href={replyTarget.media_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label="İçeriği yeni sekmede aç"
                            sx={{ display: 'inline-flex', alignItems: 'center' }}
                          >
                            <OpenInNewIcon sx={{ fontSize: 14 }} />
                          </Link>
                        )}
                      </Stack>
                    )}
                    <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'break-word' }}>
                      {replyTarget.text}
                    </Typography>
                  </Stack>
                </Paper>

                {/* Canned Replies */}
                {cannedReplies.length > 0 && (
                  <Stack spacing={1}>
                    <Stack direction="row" spacing={0.6} sx={{ alignItems: 'center' }}>
                      <QuickreplyOutlinedIcon fontSize="small" color="primary" />
                      <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 750 }}>
                        Pinset Hazır Yanıtları (dokunup düzenleyebilirsiniz)
                      </Typography>
                    </Stack>
                    <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: 'wrap' }}>
                      {cannedReplies.map((cr) => (
                        <Chip
                          key={cr.id || cr.label}
                          clickable
                          variant="outlined"
                          color="primary"
                          label={cr.label}
                          onClick={() => setReplyText(cr.text || '')}
                          sx={{ minHeight: 38 }}
                        />
                      ))}
                    </Stack>
                  </Stack>
                )}

                {/* Reply Composer Input */}
                <Stack spacing={0.75}>
                  <TextField
                    fullWidth
                    multiline
                    minRows={3}
                    maxRows={6}
                    label="Yanıtınız"
                    placeholder={`${replyTarget.author || 'Kullanıcı'} yorumuna yanıt yazın...`}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    slotProps={{ htmlInput: { maxLength: 1000 } }}
                  />
                  <Typography variant="caption" color="text.secondary" sx={{ textAlign: 'right' }}>
                    {replyText.length} / 1000 karakter
                  </Typography>
                </Stack>

                {/* Secondary Instagram Moderation inside Drawer */}
                {effectiveOwner &&
                  replyTarget.platform === 'instagram' &&
                  replyTarget.can_hide !== false &&
                  !replyTarget.author_is_owner && (
                    <>
                      <Divider />
                      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
                        <Typography variant="caption" color="text.secondary">
                          Instagram moderasyonu
                        </Typography>
                        <Button
                          size="small"
                          variant="outlined"
                          color={replyTarget.hidden ? 'success' : 'warning'}
                          disabled={replyBusy}
                          startIcon={
                            replyTarget.hidden ? <VisibilityOutlinedIcon /> : <VisibilityOffOutlinedIcon />
                          }
                          onClick={() => setHideTarget(replyTarget)}
                          sx={{ minHeight: 44 }}
                        >
                          {replyTarget.hidden ? 'Tekrar Göster' : 'Yorumu Gizle'}
                        </Button>
                      </Stack>
                    </>
                  )}
              </Stack>
            </Box>

            {/* Sticky Drawer Footer */}
            <Stack
              direction={{ xs: 'column-reverse', sm: 'row' }}
              spacing={1}
              sx={{
                px: 2,
                pt: 1.5,
                pb: 'max(14px, env(safe-area-inset-bottom, 14px))',
                borderTop: 1,
                borderColor: 'divider',
                bgcolor: 'background.paper',
                justifyContent: 'flex-end',
                flexShrink: 0
              }}
            >
              <Button
                variant="outlined"
                disabled={replyBusy}
                onClick={handleCloseReplyDrawer}
                sx={{ minHeight: 46, width: { xs: '100%', sm: 'auto' } }}
              >
                Vazgeç
              </Button>
              <Button
                variant="contained"
                disabled={replyBusy || !replyText.trim()}
                startIcon={replyBusy ? <CircularProgress size={16} color="inherit" /> : <SendRoundedIcon />}
                onClick={handleSendReply}
                sx={{ minHeight: 46, width: { xs: '100%', sm: 'auto' } }}
              >
                Yanıtı Gönder
              </Button>
            </Stack>
          </>
        )}
      </Drawer>

      {/* Instagram Hide/Unhide Confirmation Dialog */}
      <Dialog
        open={Boolean(hideTarget)}
        onClose={() => !hideBusy && setHideTarget(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>
          {hideTarget?.hidden ? 'Instagram Yorumunu Göster' : 'Instagram Yorumunu Gizle'}
        </DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ mb: 1.25 }}>
            {hideTarget?.hidden
              ? `${hideTarget?.author || 'Bu kullanıcının'} yorumu tekrar herkese görünür yapılacak.`
              : `${hideTarget?.author || 'Bu kullanıcının'} yorumu diğer takipçilerden gizlenecek. İstediğiniz zaman tekrar görünür yapabilirsiniz.`}
          </DialogContentText>
          {hideTarget?.text && (
            <Paper variant="outlined" sx={{ p: 1.25, borderRadius: 2 }}>
              <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'break-word' }}>
                {hideTarget.text}
              </Typography>
            </Paper>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 2.5, pb: 2, gap: 1 }}>
          <Button
            disabled={hideBusy}
            onClick={() => setHideTarget(null)}
            sx={{ minHeight: 44 }}
          >
            Vazgeç
          </Button>
          <Button
            variant="contained"
            color={hideTarget?.hidden ? 'success' : 'warning'}
            disabled={hideBusy}
            startIcon={
              hideBusy ? (
                <CircularProgress size={16} color="inherit" />
              ) : hideTarget?.hidden ? (
                <VisibilityOutlinedIcon />
              ) : (
                <VisibilityOffOutlinedIcon />
              )
            }
            onClick={handleConfirmToggleHide}
            sx={{ minHeight: 44 }}
          >
            {hideTarget?.hidden ? 'Tekrar Göster' : 'Gizle'}
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  )
}

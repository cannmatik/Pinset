import { useEffect, useState } from 'react'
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
  FormControlLabel,
  Paper,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography
} from '@mui/material'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import LinkIcon from '@mui/icons-material/Link'
import SyncIcon from '@mui/icons-material/Sync'
import LinkOffIcon from '@mui/icons-material/LinkOff'
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutlined'
import WarningAmberIcon from '@mui/icons-material/WarningAmber'
import SaveOutlinedIcon from '@mui/icons-material/SaveOutlined'
import OpenInNewIcon from '@mui/icons-material/OpenInNew'
import PublicOutlinedIcon from '@mui/icons-material/PublicOutlined'
import AccountBalanceWalletOutlinedIcon from '@mui/icons-material/AccountBalanceWalletOutlined'
import { OAUTH_DEFAULTS, PLATFORM_LABELS, PLATFORM_SHORT_LABELS, isSafeHttps, isStrictHttps } from '../constants'
import { FALLBACK_EXTERNAL_SERVICE_GROUPS, callOAuth, callSocial } from '../api'

const PROFILE_DEFAULTS = {
  instagram: {
    handle: '@pinset.mantar',
    profile_url: 'https://www.instagram.com/pinset.mantar/',
    is_active: true
  },
  tiktok: {
    handle: '@pinset.mantar',
    profile_url: 'https://www.tiktok.com/@pinset.mantar',
    is_active: true
  },
  youtube: {
    handle: 'Pinset Mantar',
    profile_url: 'https://www.youtube.com/channel/UC4FJ3IXzpO-1_ZOP7TckNVg',
    is_active: true
  },
  x: {
    handle: '',
    profile_url: '',
    is_active: false
  }
}

export default function ChannelsTab({
  state,
  initialEngine = 'oauth',
  settingUpYoutube = false,
  externalServiceGroups,
  onOpenFinance,
  onSetupYoutubeBranding,
  onRefresh,
  onConfirm,
  onNotify
}) {
  const [engineTab, setEngineTab] = useState(initialEngine)
  const [postizUrl, setPostizUrl] = useState('')
  const [postizKey, setPostizKey] = useState('')
  const [busy, setBusy] = useState(false)
  const [draftProfiles, setDraftProfiles] = useState({})

  const isOwner = Boolean(state.owner)
  const connections = state.connections || []
  const oauthEnv = state.oauth_env || {}
  const apiEnv = state.api_env || {}

  const postizConn = connections.find((c) => c.provider === 'postiz') || null
  const postizConnected = Boolean(postizConn && postizConn.connected)

  useEffect(() => {
    setEngineTab(initialEngine)
  }, [initialEngine])

  useEffect(() => {
    if (postizConn?.base_url) setPostizUrl(postizConn.base_url)
  }, [postizConn?.base_url])

  useEffect(() => {
    const existing = new Map((state.profiles || []).map((p) => [p.platform, p]))
    const next = {}
    for (const key of ['instagram', 'tiktok', 'youtube', 'x']) {
      const def = PROFILE_DEFAULTS[key]
      const prof = existing.get(key) || {
        platform: key,
        handle: def.handle,
        profile_url: def.profile_url,
        bio_link: '',
        tagline: '',
        webhook_url: '',
        webhook_configured: false,
        api_env_configured: false,
        is_active: def.is_active
      }
      next[key] = { ...prof }
    }
    setDraftProfiles(next)
  }, [state.profiles])

  const handleSavePostiz = async () => {
    if (!isStrictHttps(postizUrl)) {
      onNotify('Geçerli bir https:// Postiz URL adresi girin.', 'warning')
      return
    }
    if (!postizKey.trim() && !postizConnected) {
      onNotify('İlk bağlantı için Postiz API anahtarı gerekli.', 'warning')
      return
    }
    setBusy(true)
    try {
      await callSocial({
        action: 'save_postiz_config',
        base_url: postizUrl.trim(),
        api_key: postizKey.trim(),
        sync: true
      })
      setPostizKey('')
      await onRefresh()
      onNotify('Postiz köprüsü kaydedildi ve kanallar çekildi.', 'success')
    } catch (e) {
      onNotify(e.message || 'Postiz kaydedilemedi.', 'error')
    } finally {
      setBusy(false)
    }
  }

  const handleSyncPostiz = async () => {
    setBusy(true)
    try {
      await callSocial({ action: 'sync_postiz' })
      await onRefresh()
      onNotify('Postiz kanalları yenilendi.', 'success')
    } catch (e) {
      onNotify(e.message || 'Kanallar yenilenemedi.', 'error')
    } finally {
      setBusy(false)
    }
  }

  const handleDisconnect = (provider, label) => {
    onConfirm({
      title: `${label} bağlantısı kesilsin mi?`,
      message: 'Bağlı oturum ve şifreli anahtar sunucudan kaldırılır.',
      confirmLabel: 'Bağlantıyı Kes',
      danger: true,
      onConfirm: async () => {
        await callSocial({ action: 'disconnect_connection', provider })
        if (provider === 'postiz') {
          setPostizUrl('')
          setPostizKey('')
        }
        await onRefresh()
        onNotify(`${label} bağlantısı kesildi.`, 'info')
      }
    })
  }

  const handleStartOAuth = async (provider) => {
    setBusy(true)
    try {
      const res = await callOAuth({ action: 'start_oauth', provider })
      if (!res?.auth_url || !isStrictHttps(res.auth_url)) {
        throw new Error('Geçerli bir OAuth adresi alınamadı.')
      }
      window.location.href = res.auth_url
    } catch (e) {
      onNotify(e.message || 'OAuth başlatılamadı.', 'error')
    } finally {
      setBusy(false)
    }
  }

  const handleSaveProfile = async (key) => {
    const prof = draftProfiles[key]
    if (!prof) return
    setBusy(true)
    try {
      const payload = {
        action: 'save_profile',
        platform: key,
        handle: String(prof.handle || '').trim(),
        profile_url: String(prof.profile_url || '').trim(),
        bio_link: String(prof.bio_link || '').trim(),
        tagline: String(prof.tagline || '').trim(),
        is_active: prof.is_active !== false
      }
      if (isOwner) payload.webhook_url = String(prof.webhook_url || '').trim()
      await callSocial(payload)
      await onRefresh()
      onNotify(`${PLATFORM_LABELS[key]} profili kaydedildi.`, 'success')
    } catch (e) {
      onNotify(e.message || 'Profil kaydedilemedi.', 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Stack spacing={2.5}>
      <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: 3 }}>
        <Stack
          direction="row"
          sx={{ justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 1 }}
        >
          <Box>
            <Typography variant="overline" color="primary" sx={{ fontWeight: 800 }}>
              Yayın Motoru &amp; OAuth
            </Typography>
            <Typography variant="h6">Instagram, TikTok &amp; YouTube Bağlantıları</Typography>
          </Box>
          <Chip
            size="small"
            color={oauthEnv.postiz_secret_ready ? 'success' : 'warning'}
            variant="outlined"
            label={oauthEnv.postiz_secret_ready ? 'Şifreleme Hazır' : 'Anahtar Bekliyor'}
          />
        </Stack>

        <Tabs
          value={engineTab}
          onChange={(_, v) => setEngineTab(v)}
          sx={{ mt: 1.5, borderBottom: 1, borderColor: 'divider' }}
        >
          <Tab value="oauth" label="Doğrudan OAuth Bağlantısı" />
          <Tab value="postiz" label="Postiz Köprüsü" />
        </Tabs>

        {engineTab === 'postiz' && (
          <Stack spacing={2} sx={{ pt: 2 }}>
            <Stack
              direction="row"
              sx={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}
            >
              <Typography variant="body2" color="text.secondary">
                Kendi sunucunuzdaki gitroomhq/postiz-app örneğini bağlayarak tüm kanalları tek istekle zamanlayın ve yayımlayın.
              </Typography>
              <Chip
                size="small"
                color={postizConnected ? 'success' : 'warning'}
                icon={postizConnected ? <CheckCircleOutlineIcon /> : <WarningAmberIcon />}
                label={postizConnected ? 'Bağlı' : 'Bağlı Değil'}
              />
            </Stack>

            {isOwner ? (
              <Stack spacing={1.5}>
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25}>
                  <TextField
                    size="small"
                    fullWidth
                    label="Postiz URL (https://)"
                    placeholder="https://postiz.alanadiniz.com"
                    value={postizUrl}
                    onChange={(e) => setPostizUrl(e.target.value)}
                  />
                  <TextField
                    size="small"
                    fullWidth
                    type="password"
                    label="API Anahtarı (şifreli saklanır)"
                    placeholder={postizConnected ? 'Değiştirmek için yenisini girin' : 'API anahtarınızı yapıştırın'}
                    value={postizKey}
                    onChange={(e) => setPostizKey(e.target.value)}
                  />
                </Stack>
                <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
                  <Button
                    variant="contained"
                    disabled={busy}
                    startIcon={<LinkIcon />}
                    onClick={handleSavePostiz}
                  >
                    Kaydet &amp; Kanalları Çek
                  </Button>
                  <Button
                    variant="outlined"
                    disabled={busy || !postizConnected}
                    startIcon={<SyncIcon />}
                    onClick={handleSyncPostiz}
                  >
                    Kanalları Yenile
                  </Button>
                  <Button
                    variant="outlined"
                    color="error"
                    disabled={busy || !postizConnected}
                    startIcon={<LinkOffIcon />}
                    onClick={() => handleDisconnect('postiz', 'Postiz köprü')}
                  >
                    Bağlantıyı Kes
                  </Button>
                </Stack>
              </Stack>
            ) : (
              <Alert severity="info">Postiz URL ve API anahtarını yalnızca pano sahibi düzenleyebilir.</Alert>
            )}

            <Box>
              <Typography variant="overline" color="text.secondary" sx={{ fontWeight: 750 }}>
                Senkronize Kanallar
              </Typography>
              <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: 'wrap', mt: 0.75 }}>
                {(postizConn?.integrations || []).length ? (
                  postizConn.integrations.map((item) => (
                    <Chip
                      key={item.id || `${item.provider}-${item.name}`}
                      label={`${PLATFORM_SHORT_LABELS[String(item.provider || '').toLowerCase()] || item.provider}: ${item.name || item.id}`}
                      color="primary"
                      variant="outlined"
                    />
                  ))
                ) : (
                  <Typography variant="caption" color="text.secondary">
                    Postiz bağlandığında IG / TikTok / YouTube kanalları burada görünür.
                  </Typography>
                )}
              </Stack>
            </Box>
          </Stack>
        )}

        {engineTab === 'oauth' && (
          <Box
            sx={{
              pt: 2,
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', md: 'repeat(3, minmax(0, 1fr))' },
              gap: 1.5
            }}
          >
            {['instagram', 'tiktok', 'youtube'].map((provider) => {
              const def = OAUTH_DEFAULTS[provider]
              const conn = connections.find((c) => c.provider === provider) || null
              const connected = Boolean(conn && conn.connected)
              const envReady = Boolean(oauthEnv[provider] || apiEnv[provider])
              return (
                <Paper
                  key={provider}
                  variant="outlined"
                  sx={{ p: 2, borderRadius: 2.5, display: 'flex', flexDirection: 'column', gap: 1.25 }}
                >
                  <Stack
                    direction="row"
                    sx={{ justifyContent: 'space-between', alignItems: 'flex-start', gap: 1 }}
                  >
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="h6" sx={{ fontSize: '1.1rem' }}>
                        {def.label}
                      </Typography>
                      <Typography variant="caption" color="primary" sx={{ fontWeight: 700, display: 'block' }}>
                        {conn?.account_name || def.handle}
                      </Typography>
                    </Box>
                    <Chip
                      size="small"
                      color={connected ? 'success' : envReady ? 'primary' : 'warning'}
                      label={connected ? 'Bağlı' : envReady ? 'API Env Hazır' : 'Kurulum Bekliyor'}
                      sx={{ flexShrink: 0 }}
                    />
                  </Stack>
                  <Typography variant="caption" color="text.secondary">
                    {def.note}
                  </Typography>
                  {connected && conn.token_expires_at && (
                    <Typography variant="caption" color="text.secondary">
                      Yenileme:{' '}
                      {new Date(conn.token_expires_at).toLocaleDateString('tr-TR', {
                        timeZone: 'Europe/Istanbul'
                      })}
                    </Typography>
                  )}
                  <Box sx={{ mt: 'auto', pt: 0.5 }}>
                    {isOwner ? (
                      <Stack spacing={1}>
                        <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 1 }}>
                          <Button
                            size="small"
                            variant={connected ? 'outlined' : 'contained'}
                            disabled={busy}
                            onClick={() => handleStartOAuth(provider)}
                          >
                            {connected ? 'Yeniden Bağla' : 'Hesabı Bağla (OAuth)'}
                          </Button>
                          {connected && (
                            <Button
                              size="small"
                              variant="outlined"
                              color="error"
                              disabled={busy}
                              onClick={() => handleDisconnect(provider, `${def.label} OAuth`)}
                            >
                              Kes
                            </Button>
                          )}
                        </Stack>
                        {provider === 'youtube' && connected && onSetupYoutubeBranding && (
                          <Button
                            fullWidth
                            size="small"
                            variant="outlined"
                            color="secondary"
                            disabled={busy || settingUpYoutube}
                            startIcon={settingUpYoutube ? <CircularProgress size={14} color="inherit" /> : undefined}
                            onClick={onSetupYoutubeBranding}
                          >
                            Banner &amp; Watermark&apos;ı API ile Kur
                          </Button>
                        )}
                      </Stack>
                    ) : (
                      <Typography variant="caption" color="text.secondary">
                        Bağlantıyı yalnızca pano sahibi yönetir.
                      </Typography>
                    )}
                  </Box>
                </Paper>
              )
            })}
          </Box>
        )}
      </Paper>

      {/* Collapsible Profile Cards */}
      <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: 3 }}>
        <Stack
          direction="row"
          sx={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1, mb: 1.5 }}
        >
          <Box>
            <Typography variant="overline" color="primary" sx={{ fontWeight: 800 }}>
              Hesap Profilleri
            </Typography>
            <Typography variant="h6">Sosyal Medya Kanalları</Typography>
          </Box>
          <Chip
            size="small"
            variant="outlined"
            label={isOwner ? 'Webhook: Yönetici yetkisi' : 'Webhook: Salt okunur'}
          />
        </Stack>

        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' },
            gap: 1.5
          }}
        >
          {['instagram', 'tiktok', 'youtube', 'x'].map((key) => {
            const prof = draftProfiles[key] || { platform: key }
            const linkReady = Boolean(prof.profile_url && String(prof.profile_url).startsWith('https://'))
            const hookReady = Boolean(prof.webhook_configured)
            const apiReady = Boolean(prof.api_env_configured || apiEnv[key] || oauthEnv[key])
            const oauthConnected = connections.some((c) => c.provider === key && c.connected)
            return (
              <Accordion key={key} variant="outlined" disableGutters sx={{ borderRadius: 2 }}>
                <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                  <Stack spacing={0.75} sx={{ width: '100%', pr: 1, minWidth: 0 }}>
                    <Stack
                      direction="row"
                      sx={{ justifyContent: 'space-between', alignItems: 'center', gap: 1, width: '100%' }}
                    >
                      <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                        {PLATFORM_LABELS[key]}
                      </Typography>
                      <Typography variant="caption" color="primary" noWrap sx={{ fontWeight: 700 }}>
                        {prof.handle || 'Tanımlanmadı'}
                      </Typography>
                    </Stack>
                    <Stack direction="row" spacing={0.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
                      <Chip
                        size="small"
                        color={linkReady ? 'success' : 'default'}
                        variant={linkReady ? 'filled' : 'outlined'}
                        label={linkReady ? 'Profil Linki Bağlı' : 'Profil Linki Yok'}
                        sx={{ height: 22 }}
                      />
                      <Chip
                        size="small"
                        color={hookReady ? 'success' : 'default'}
                        variant={hookReady ? 'filled' : 'outlined'}
                        label={hookReady ? 'Webhook Hazır' : 'Webhook Yok'}
                        sx={{ height: 22 }}
                      />
                      <Chip
                        size="small"
                        color={oauthConnected ? 'success' : apiReady ? 'primary' : 'warning'}
                        variant={oauthConnected ? 'filled' : 'outlined'}
                        label={oauthConnected ? 'OAuth Bağlı' : apiReady ? 'API Env Hazır' : 'Kurulum Bekliyor'}
                        sx={{ height: 22 }}
                      />
                    </Stack>
                  </Stack>
                </AccordionSummary>
                <AccordionDetails>
                  <Stack spacing={1.25}>
                    <TextField
                      size="small"
                      fullWidth
                      label="Kullanıcı adı"
                      value={prof.handle || ''}
                      onChange={(e) =>
                        setDraftProfiles((p) => ({
                          ...p,
                          [key]: { ...p[key], handle: e.target.value }
                        }))
                      }
                    />
                    <TextField
                      size="small"
                      fullWidth
                      label="Profil URL (https://)"
                      value={prof.profile_url || ''}
                      onChange={(e) =>
                        setDraftProfiles((p) => ({
                          ...p,
                          [key]: { ...p[key], profile_url: e.target.value }
                        }))
                      }
                    />
                    <TextField
                      size="small"
                      fullWidth
                      label="Bio linki (https://)"
                      value={prof.bio_link || ''}
                      onChange={(e) =>
                        setDraftProfiles((p) => ({
                          ...p,
                          [key]: { ...p[key], bio_link: e.target.value }
                        }))
                      }
                    />
                    <TextField
                      size="small"
                      fullWidth
                      label="Kısa kanal açıklaması"
                      value={prof.tagline || ''}
                      onChange={(e) =>
                        setDraftProfiles((p) => ({
                          ...p,
                          [key]: { ...p[key], tagline: e.target.value }
                        }))
                      }
                    />
                    {isOwner && (
                      <TextField
                        size="small"
                        fullWidth
                        label="Webhook URL (Make.com / n8n / Zapier / Metricool)"
                        placeholder="https://hook.eu1.make.com/..."
                        value={prof.webhook_url || ''}
                        onChange={(e) =>
                          setDraftProfiles((p) => ({
                            ...p,
                            [key]: { ...p[key], webhook_url: e.target.value }
                          }))
                        }
                      />
                    )}
                    <FormControlLabel
                      control={
                        <Checkbox
                          checked={prof.is_active !== false}
                          onChange={(e) =>
                            setDraftProfiles((p) => ({
                              ...p,
                              [key]: { ...p[key], is_active: e.target.checked }
                            }))
                          }
                        />
                      }
                      label="Web sitesinde göster"
                    />
                    <Button
                      size="small"
                      variant="outlined"
                      disabled={busy}
                      startIcon={<SaveOutlinedIcon />}
                      onClick={() => handleSaveProfile(key)}
                      sx={{ alignSelf: 'flex-start' }}
                    >
                      Profili Kaydet
                    </Button>
                  </Stack>
                </AccordionDetails>
              </Accordion>
            )
          })}
        </Box>
      </Paper>

      {/* External Services & Profiles Directory Quick-Links */}
      <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: 3 }}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={1.25}
          sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'center' }, mb: 2 }}
        >
          <Box sx={{ minWidth: 0 }}>
            <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
              <PublicOutlinedIcon fontSize="small" color="primary" />
              <Typography variant="overline" color="primary" sx={{ fontWeight: 800 }}>
                Tek Tık Konsol &amp; Hesap Dizini
              </Typography>
            </Stack>
            <Typography variant="h6">Dış Servisler &amp; Profillerimiz</Typography>
          </Box>
          {onOpenFinance && (
            <Button
              size="small"
              variant="outlined"
              startIcon={<AccountBalanceWalletOutlinedIcon />}
              onClick={onOpenFinance}
              sx={{ minHeight: 44, alignSelf: { xs: 'stretch', sm: 'auto' } }}
            >
              Finans &amp; Limitler Sekmesi
            </Button>
          )}
        </Stack>

        <Stack spacing={2}>
          {(Array.isArray(externalServiceGroups) && externalServiceGroups.length
            ? externalServiceGroups
            : FALLBACK_EXTERNAL_SERVICE_GROUPS
          ).map((grp) => (
            <Box key={grp.category || grp.label}>
              <Typography
                variant="overline"
                color="text.secondary"
                sx={{ fontWeight: 800, display: 'block', mb: 1 }}
              >
                {grp.label}
              </Typography>
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' },
                  gap: 1.25
                }}
              >
                {(grp.items || []).map((svc) => {
                  const statusChip =
                    svc.status === 'active'
                      ? { label: 'Aktif', color: 'success' }
                      : svc.status === 'paused'
                        ? { label: 'Duraklatıldı', color: 'warning' }
                        : svc.status === 'needs_attention'
                          ? { label: 'İlgilenilmeli', color: 'error' }
                          : { label: 'Ücretsiz', color: 'default' }
                  const links = Array.isArray(svc.links) && svc.links.length
                    ? svc.links.filter((l) => isSafeHttps(l.url))
                    : isSafeHttps(svc.url)
                      ? [{ label: 'Konsolu Aç', url: svc.url }]
                      : []
                  return (
                    <Paper
                      key={svc.id || svc.name}
                      variant="outlined"
                      sx={{
                        p: 1.5,
                        borderRadius: 2,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 0.75,
                        minWidth: 0
                      }}
                    >
                      <Stack
                        direction="row"
                        spacing={1}
                        sx={{ justifyContent: 'space-between', alignItems: 'flex-start', gap: 1 }}
                      >
                        <Box sx={{ minWidth: 0 }}>
                          <Typography variant="subtitle2" sx={{ fontWeight: 750, overflowWrap: 'break-word' }}>
                            {svc.name}
                          </Typography>
                          {svc.account_label && (
                            <Typography
                              variant="caption"
                              color="text.secondary"
                              sx={{
                                display: 'block',
                                fontFamily: 'ui-monospace, Consolas, monospace',
                                overflowWrap: 'anywhere'
                              }}
                            >
                              {svc.account_label}
                            </Typography>
                          )}
                        </Box>
                        <Chip
                          size="small"
                          color={statusChip.color}
                          variant={svc.status === 'free' ? 'outlined' : 'filled'}
                          label={statusChip.label}
                          sx={{ height: 22, flexShrink: 0 }}
                        />
                      </Stack>
                      {svc.plan && (
                        <Typography variant="caption" color="primary" sx={{ fontWeight: 700 }}>
                          {svc.plan}
                        </Typography>
                      )}
                      {links.length > 0 && (
                        <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: 'wrap', mt: 'auto', pt: 0.5 }}>
                          {links.map((lnk) => (
                            <Button
                              key={lnk.label + lnk.url}
                              size="small"
                              variant="outlined"
                              component="a"
                              href={lnk.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              endIcon={<OpenInNewIcon sx={{ fontSize: 14 }} />}
                              sx={{ minHeight: 38, fontSize: '0.78rem', px: 1.25 }}
                            >
                              {lnk.label}
                            </Button>
                          ))}
                        </Stack>
                      )}
                    </Paper>
                  )
                })}
              </Box>
            </Box>
          ))}
        </Stack>
      </Paper>
    </Stack>
  )
}

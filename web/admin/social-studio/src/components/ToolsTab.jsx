import { useMemo, useRef, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  FormControl,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  TextField,
  Typography
} from '@mui/material'
import ContentCopyIcon from '@mui/icons-material/ContentCopy'
import UploadFileIcon from '@mui/icons-material/UploadFile'
import AutoAwesomeMotionIcon from '@mui/icons-material/AutoAwesomeMotion'
import ClearIcon from '@mui/icons-material/Clear'
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutlined'
import { z } from 'zod'
import { POST_PLATFORMS, STARTER_SEED, computeUtm, copyToClipboard } from '../constants'
import { callSocial } from '../api'

const IMPORT_ITEM_SCHEMA = z
  .object({
    id: z.string().min(1).max(120).optional(),
    slug: z.string().min(1).max(120).optional(),
    platform: z.enum(POST_PLATFORMS).optional(),
    target_platforms: z.array(z.enum(POST_PLATFORMS)).min(1).optional(),
    title: z.string({ error: 'Başlık metin olmalıdır.' }).trim().min(1, 'Başlık boş olamaz.').max(200, 'Başlık en fazla 200 karakter olabilir.'),
    caption: z.string().max(5000).optional(),
    hook: z.string().max(600).optional(),
    script: z.string().max(12000).optional(),
    visual_brief: z.string().max(4000).optional(),
    pillar: z.string().max(80).optional(),
    status: z.string().max(40).optional(),
    hashtags: z.union([z.string(), z.array(z.string())]).optional(),
    campaign_slug: z.string().max(120).optional(),
    utm_url: z.string().url('Geçersiz UTM bağlantısı.').optional().or(z.literal('')),
    media_url: z.string().url('Geçersiz medya bağlantısı.').optional().or(z.literal('')),
    week: z.coerce.number().int().min(1).max(52).nullable().optional(),
    day: z.coerce.number().int().min(1).max(31).nullable().optional(),
    scheduled_date: z.string().max(32).nullable().optional(),
    featured_on_site: z.boolean().optional()
  })
  .passthrough()

const IMPORT_PAYLOAD_SCHEMA = z.union([
  z.array(IMPORT_ITEM_SCHEMA).min(1, 'En az 1 gönderi öğesi gereklidir.'),
  z
    .object({
      posts: z.array(IMPORT_ITEM_SCHEMA).min(1, 'posts dizisi boş olamaz.')
    })
    .passthrough(),
  z
    .object({
      items: z.array(IMPORT_ITEM_SCHEMA).min(1, 'items dizisi boş olamaz.')
    })
    .passthrough(),
  z
    .object({
      calendar: z.array(IMPORT_ITEM_SCHEMA).min(1, 'calendar dizisi boş olamaz.')
    })
    .passthrough()
])

function formatZodIssues(error) {
  const issues = Array.isArray(error?.issues) ? error.issues : []
  if (!issues.length) return ['JSON şeması doğrulanamadı.']
  return issues.slice(0, 6).map((issue) => {
    const path = Array.isArray(issue.path) && issue.path.length
      ? issue.path
          .map((seg, i) => (typeof seg === 'number' ? `[${seg + 1}]` : i === 0 ? String(seg) : `.${seg}`))
          .join('')
      : 'kök'
    return `${path}: ${issue.message}`
  })
}

function validateImportJson(raw) {
  let parsed
  try {
    parsed = JSON.parse(raw)
  } catch (err) {
    return {
      ok: false,
      errors: [`Geçersiz JSON sözdizimi: ${err?.message || 'ayrıştırma hatası'}`],
      items: []
    }
  }
  const result = IMPORT_PAYLOAD_SCHEMA.safeParse(parsed)
  if (!result.success) {
    return {
      ok: false,
      errors: formatZodIssues(result.error),
      items: []
    }
  }
  const data = result.data
  const items = Array.isArray(data) ? data : data.posts || data.items || data.calendar || []
  return {
    ok: true,
    errors: [],
    items
  }
}

export default function ToolsTab({ onRefresh, onNotify }) {
  const [utmPlatform, setUtmPlatform] = useState('instagram')
  const [utmMedium, setUtmMedium] = useState('social')
  const [utmCampaign, setUtmCampaign] = useState('')
  const [importText, setImportText] = useState('')
  const [validationResult, setValidationResult] = useState(null)
  const [importing, setImporting] = useState(false)
  const fileRef = useRef(null)

  const utmUrl = useMemo(
    () => computeUtm(utmPlatform, utmCampaign, utmMedium),
    [utmPlatform, utmCampaign, utmMedium]
  )

  const handleImportItems = async (items, label) => {
    setImporting(true)
    try {
      const res = await callSocial({ action: 'bulk_import', items })
      setImportText('')
      setValidationResult(null)
      await onRefresh()
      onNotify(
        `${label}: ${res?.inserted || 0} eklendi, ${res?.skipped || 0} atlandı${res?.errors?.length ? `, ${res.errors.length} hatalı` : ''}.`,
        'success'
      )
    } catch (e) {
      onNotify(e.message || 'İçe aktarım başarısız.', 'error')
    } finally {
      setImporting(false)
    }
  }

  const handleValidateOnly = () => {
    const raw = importText.trim()
    if (!raw) {
      setValidationResult({ ok: false, errors: ['Önce JSON dosyası seçin veya metin yapıştırın.'], items: [] })
      return
    }
    const res = validateImportJson(raw)
    setValidationResult(res)
    if (res.ok) {
      onNotify(`Şema doğrulaması başarılı: ${res.items.length} gönderi içe aktarılmaya hazır.`, 'success')
    } else {
      onNotify('JSON doğrulama hatası bulundu.', 'warning')
    }
  }

  const handleRunImport = () => {
    const raw = importText.trim()
    if (!raw) {
      onNotify('Önce JSON dosyası seçin veya metin yapıştırın.', 'warning')
      return
    }
    const res = validateImportJson(raw)
    setValidationResult(res)
    if (!res.ok) {
      onNotify(res.errors[0] || 'Geçersiz JSON şeması.', 'error')
      return
    }
    handleImportItems(res.items, 'İçe aktarım')
  }

  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', lg: 'repeat(2, minmax(0, 1fr))' },
        gap: 2,
        alignItems: 'start'
      }}
    >
      {/* UTM Builder */}
      <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: 3 }}>
        <Typography variant="overline" color="primary" sx={{ fontWeight: 800 }}>
          Ölçüm
        </Typography>
        <Typography variant="h6" sx={{ mb: 2 }}>
          UTM Kampanya Link Üretici
        </Typography>

        <Stack spacing={1.5}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25}>
            <FormControl size="small" fullWidth>
              <InputLabel>Platform</InputLabel>
              <Select
                label="Platform"
                value={utmPlatform}
                onChange={(e) => setUtmPlatform(e.target.value)}
              >
                <MenuItem value="instagram">Instagram</MenuItem>
                <MenuItem value="tiktok">TikTok</MenuItem>
                <MenuItem value="youtube">YouTube Shorts</MenuItem>
                <MenuItem value="x">X</MenuItem>
                <MenuItem value="site">Web Sitesi</MenuItem>
              </Select>
            </FormControl>
            <FormControl size="small" fullWidth>
              <InputLabel>Ortam (medium)</InputLabel>
              <Select
                label="Ortam (medium)"
                value={utmMedium}
                onChange={(e) => setUtmMedium(e.target.value)}
              >
                <MenuItem value="social">social</MenuItem>
                <MenuItem value="bio">bio</MenuItem>
                <MenuItem value="reel">reel</MenuItem>
                <MenuItem value="story">story</MenuItem>
                <MenuItem value="paid_social">paid_social</MenuItem>
              </Select>
            </FormControl>
          </Stack>
          <TextField
            size="small"
            fullWidth
            label="Kampanya Kodu"
            placeholder="ornek: ilk-pinset-w1"
            value={utmCampaign}
            onChange={(e) => setUtmCampaign(e.target.value)}
            slotProps={{ htmlInput: { maxLength: 80 } }}
          />
          <TextField
            size="small"
            fullWidth
            label="Üretilen UTM Bağlantısı"
            value={utmUrl}
            slotProps={{
              input: {
                readOnly: true,
                sx: { fontFamily: 'ui-monospace, Consolas, monospace', fontSize: '0.82rem' }
              }
            }}
          />
          <Button
            variant="contained"
            startIcon={<ContentCopyIcon />}
            onClick={async () => {
              const ok = await copyToClipboard(utmUrl)
              onNotify(ok ? 'UTM bağlantısı kopyalandı.' : 'Kopyalanamadı.', ok ? 'success' : 'error')
            }}
            sx={{ alignSelf: 'flex-start' }}
          >
            Linki Kopyala
          </Button>
        </Stack>
      </Paper>

      {/* JSON / Seed Importer with Zod v4 Validation */}
      <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: 3 }}>
        <Stack
          direction="row"
          sx={{ justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 1, mb: 1.5 }}
        >
          <Box>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
              <Typography variant="overline" color="primary" sx={{ fontWeight: 800 }}>
                Toplu İçe Aktarım
              </Typography>
              <Chip size="small" variant="outlined" color="secondary" label="Zod v4 Doğrulama" sx={{ height: 20 }} />
            </Stack>
            <Typography variant="h6">JSON İçerik Paketi</Typography>
          </Box>
          <Button
            size="small"
            variant="outlined"
            disabled={importing}
            startIcon={<AutoAwesomeMotionIcon />}
            onClick={() => handleImportItems(STARTER_SEED, 'Başlangıç paketi')}
          >
            Başlangıç Paketi (6)
          </Button>
        </Stack>

        <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
          data/social_content_seed.json veya başka bir gönderi dizisi dosyasını seçip yükleyin. Zod şeması başlık, platform ve bağlantıları kaydetmeden önce kontrol eder; aynı slug kayıtları tekrar eklenmez.
        </Typography>

        <Stack spacing={1.25}>
          <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
            <Button
              size="small"
              variant="outlined"
              startIcon={<UploadFileIcon />}
              onClick={() => fileRef.current?.click()}
            >
              JSON Dosyası Seç
            </Button>
            <Button
              size="small"
              variant="outlined"
              color="secondary"
              disabled={!importText.trim() || importing}
              startIcon={<CheckCircleOutlineIcon />}
              onClick={handleValidateOnly}
            >
              Şemayı Doğrula
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept=".json,application/json"
              hidden
              onChange={async (e) => {
                const file = e.target.files?.[0]
                e.target.value = ''
                if (!file) return
                try {
                  const text = await file.text()
                  setImportText(text)
                  const check = validateImportJson(text)
                  setValidationResult(check)
                  onNotify(
                    check.ok
                      ? `${file.name} doğrulandı (${check.items.length} gönderi hazır).`
                      : `${file.name} yüklendi ancak şema hataları bulundu.`,
                    check.ok ? 'info' : 'warning'
                  )
                } catch {
                  onNotify('Dosya okunamadı.', 'error')
                }
              }}
            />
          </Stack>

          <TextField
            multiline
            rows={6}
            fullWidth
            size="small"
            placeholder='[{"id":"w1-d1-ornek","platform":"instagram_reels","title":"...","caption":"...","hashtags":["#pinsetmantar"]}]'
            value={importText}
            onChange={(e) => {
              setImportText(e.target.value)
              if (validationResult) setValidationResult(null)
            }}
            slotProps={{
              input: {
                sx: { fontFamily: 'ui-monospace, Consolas, monospace', fontSize: '0.8rem' }
              }
            }}
          />

          {validationResult && (
            validationResult.ok ? (
              <Alert severity="success" variant="outlined">
                Şema doğrulandı: <strong>{validationResult.items.length}</strong> gönderi içe aktarılmaya hazır.
              </Alert>
            ) : (
              <Alert severity="error" variant="outlined">
                <Typography variant="body2" sx={{ fontWeight: 700, mb: 0.5 }}>
                  JSON Şema Hatası ({validationResult.errors.length})
                </Typography>
                <Stack component="ul" spacing={0.25} sx={{ pl: 2, m: 0 }}>
                  {validationResult.errors.map((err, i) => (
                    <Typography key={i} component="li" variant="caption">
                      {err}
                    </Typography>
                  ))}
                </Stack>
              </Alert>
            )
          )}

          <Stack direction="row" spacing={1}>
            <Button
              variant="contained"
              disabled={importing}
              startIcon={importing ? <CircularProgress size={16} color="inherit" /> : <UploadFileIcon />}
              onClick={handleRunImport}
            >
              İçe Aktar
            </Button>
            <Button
              variant="outlined"
              disabled={importing || !importText}
              startIcon={<ClearIcon />}
              onClick={() => {
                setImportText('')
                setValidationResult(null)
              }}
            >
              Temizle
            </Button>
          </Stack>
        </Stack>
      </Paper>
    </Box>
  )
}

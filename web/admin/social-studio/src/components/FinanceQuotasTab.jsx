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
  Divider,
  FormControl,
  IconButton,
  InputLabel,
  LinearProgress,
  MenuItem,
  Paper,
  Select,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
  useMediaQuery,
  useTheme
} from '@mui/material'
import RefreshIcon from '@mui/icons-material/Refresh'
import DownloadOutlinedIcon from '@mui/icons-material/DownloadOutlined'
import AddIcon from '@mui/icons-material/Add'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import OpenInNewIcon from '@mui/icons-material/OpenInNew'
import TuneOutlinedIcon from '@mui/icons-material/TuneOutlined'
import CloseIcon from '@mui/icons-material/Close'
import AccountBalanceWalletOutlinedIcon from '@mui/icons-material/AccountBalanceWalletOutlined'
import TrendingUpIcon from '@mui/icons-material/TrendingUp'
import TrendingDownIcon from '@mui/icons-material/TrendingDown'
import SavingsOutlinedIcon from '@mui/icons-material/SavingsOutlined'
import SubscriptionsOutlinedIcon from '@mui/icons-material/SubscriptionsOutlined'
import CampaignIcon from '@mui/icons-material/Campaign'
import SpeedOutlinedIcon from '@mui/icons-material/SpeedOutlined'
import ReceiptLongOutlinedIcon from '@mui/icons-material/ReceiptLongOutlined'
import PublicOutlinedIcon from '@mui/icons-material/PublicOutlined'
import CurrencyExchangeIcon from '@mui/icons-material/CurrencyExchange'
import WarningAmberIcon from '@mui/icons-material/WarningAmber'
import ErrorOutlinedIcon from '@mui/icons-material/ErrorOutlined'
import CheckCircleOutlinedIcon from '@mui/icons-material/CheckCircleOutlined'
import {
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
import { FALLBACK_EXTERNAL_SERVICE_GROUPS, mutateFinance } from '../api'
import { getTodayTrtDateKey, isSafeHttps } from '../constants'

const LEDGER_CATEGORY_LABELS = {
  reklam: 'Reklam',
  abonelik: 'Abonelik & Altyapı',
  api_ai: 'API & Yapay Zeka',
  tesis_egitim: 'Tesis & Eğitim',
  sponsorluk: 'Sponsorluk',
  icerik_geliri: 'İçerik Geliri',
  diger: 'Diğer'
}

const SUB_CATEGORY_LABELS = {
  altyapi: 'Altyapı & CDN',
  veritabani: 'Veritabanı',
  ai: 'Yapay Zeka / Cloud',
  reklam: 'Reklam & Analitik',
  sosyal: 'Sosyal Medya',
  yazilim: 'Yazılım & Araç',
  diger: 'Diğer'
}

const BILLING_CYCLE_LABELS = {
  free: 'Ücretsiz',
  monthly: 'Aylık',
  yearly: 'Yıllık',
  payg: 'Kullandıkça Öde (PAYG)',
  prepaid: 'Ön Ödemeli / Kredi'
}

const STATUS_META = {
  active: { label: 'Aktif', color: 'success' },
  free: { label: 'Ücretsiz', color: 'default' },
  paused: { label: 'Duraklatıldı', color: 'warning' },
  needs_attention: { label: 'İlgilenilmeli', color: 'error' }
}

const SOURCE_META = {
  live: { label: 'Canlı', color: 'success' },
  calculated: { label: 'Hesaplanan', color: 'info' },
  tracked: { label: 'İzlenen', color: 'default' }
}

const QUOTA_FILTER_OPTIONS = [
  { key: 'all', label: 'Tümü' },
  { key: 'alerts', label: 'Uyarılar' },
  { key: 'altyapi', label: 'Altyapı' },
  { key: 'veritabani', label: 'Veritabanı' },
  { key: 'ai', label: 'AI & Cloud' },
  { key: 'reklam', label: 'Reklam' },
  { key: 'sosyal', label: 'Sosyal' }
]

const MANUAL_METER_META = {
  netlify_credits_used: {
    label: 'Netlify Kullanılan Aylık Kredi',
    helper: 'Netlify Usage ekranındaki aylık kredi tüketimini girin (Limit: 300 kredi/ay).'
  },
  firebase_reads_daily: {
    label: 'Firebase Günlük Firestore Okuma',
    helper: 'Spark ücretsiz günlük limiti: 50.000 okuma/gün.',
    companionKey: 'firebase_storage_mb',
    companionLabel: 'Firebase Firestore Depolama (MB)',
    companionHelper: 'Spark ücretsiz depolama limiti: 1.024 MB.'
  },
  gcp_free_credits_used_try: {
    label: 'GCP Free Credits Kullanılan Tutar (TRY)',
    helper: '01EAE5-0A08CB-6EE077 hesabındaki ₺2.027,10 Developer Program kredisinden kullanılan tutar.'
  },
  gcp_paid_spend_try: {
    label: 'GCP Paid Mevcut Harcama (TRY)',
    helper: '016152-AE0DD3-E15C61 (AI Studio Tier 1) hesabındaki harcama tutarı.',
    companionKey: 'gcp_paid_budget_try',
    companionLabel: 'GCP Paid Hedef Aylık Bütçe (TRY)',
    companionHelper: 'Uyarı yüzdesini hesaplamak için aylık bütçe hedefi (varsayılan ₺500).'
  },
  google_ads_api_requests_today: {
    label: 'Google Ads API Günlük İstek Sayısı',
    helper: 'Explorer erişimi günlük 2.880 salt-okunur istek limiti.'
  }
}

const TOOLTIP_STYLE = {
  backgroundColor: 'var(--mui-palette-background-paper)',
  border: '1px solid var(--mui-palette-divider)',
  borderRadius: 8,
  color: 'var(--mui-palette-text-primary)',
  fontSize: 12
}

const CHART_MARGIN = { top: 8, right: 12, left: 0, bottom: 0 }

function formatCurrency(val, currency = 'TRY') {
  if (val === null || val === undefined || val === '') return '—'
  const n = Number(val)
  if (!Number.isFinite(n)) return '—'
  if (currency === 'TRY') {
    const abs = Math.abs(n).toLocaleString('tr-TR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    })
    return `${n < 0 ? '-' : ''}₺${abs}`
  }
  const abs = Math.abs(n).toFixed(2)
  return `${n < 0 ? '-' : ''}$${abs}`
}

function formatQuotaNumber(val, unit = '') {
  if (val === null || val === undefined || val === '') return '—'
  const n = Number(val)
  if (!Number.isFinite(n)) return '—'
  if (unit === 'TRY') return formatCurrency(n, 'TRY')
  if (unit === 'USD') return formatCurrency(n, 'USD')
  return n.toLocaleString('tr-TR', { maximumFractionDigits: 2 })
}

function escapeCsvCell(value) {
  const s = String(value ?? '')
  if (/[",\r\n]/.test(s)) return `"${s.replaceAll('"', '""')}"`
  return s
}

function createEmptyEntryForm() {
  return {
    id: '',
    entry_type: 'expense',
    category: 'reklam',
    title: '',
    platform: '',
    amount: '',
    currency: 'TRY',
    entry_date: getTodayTrtDateKey(0) || '2026-12-20',
    notes: ''
  }
}

function createEmptySubForm() {
  return {
    id: '',
    name: '',
    provider: '',
    category: 'altyapi',
    plan_name: '',
    billing_cycle: 'monthly',
    amount: '0',
    currency: 'TRY',
    status: 'active',
    renewal_date: '',
    console_url: '',
    quota_label: '',
    quota_limit: '',
    quota_unit: '',
    notes: ''
  }
}

export default function FinanceQuotasTab({
  data,
  loading = false,
  error = '',
  isOwner = false,
  chartsReady = true,
  onRefresh,
  onConfirm,
  onNotify
}) {
  const theme = useTheme()
  const isMobile = useMediaQuery(theme.breakpoints.down('md'))

  const [displayCurrency, setDisplayCurrency] = useState('TRY')
  const [quotaFilter, setQuotaFilter] = useState('all')
  const [ledgerTypeFilter, setLedgerTypeFilter] = useState('all')
  const [ledgerCategoryFilter, setLedgerCategoryFilter] = useState('all')
  const [ledgerMonthFilter, setLedgerMonthFilter] = useState('all')

  // Dialog states
  const [entryDialogOpen, setEntryDialogOpen] = useState(false)
  const [entryForm, setEntryForm] = useState(createEmptyEntryForm)
  const [entryBusy, setEntryBusy] = useState(false)

  const [subDialogOpen, setSubDialogOpen] = useState(false)
  const [subForm, setSubForm] = useState(createEmptySubForm)
  const [subBusy, setSubBusy] = useState(false)

  const [settingsDialog, setSettingsDialog] = useState(null) // { mode: 'rate' | 'meter', key?, quotaName?, value, companionKey?, companionValue? }
  const [settingsBusy, setSettingsBusy] = useState(false)

  const effectiveOwner = Boolean(isOwner || data?.owner)
  const settings = data?.settings || { usd_try_rate: 51, manual_meters: {} }
  const usdTryRate = Number(settings.usd_try_rate || data?.summary?.usd_try_rate || 51)
  const totals = displayCurrency === 'USD' ? data?.summary?.totals_usd : data?.summary?.totals_try
  const quotas = useMemo(() => (Array.isArray(data?.quotas) ? data.quotas : []), [data?.quotas])
  const alerts = useMemo(() => (Array.isArray(data?.alerts) ? data.alerts : []), [data?.alerts])
  const subscriptions = useMemo(
    () => (Array.isArray(data?.subscriptions) ? data.subscriptions : []),
    [data?.subscriptions]
  )
  const ledger = useMemo(() => (Array.isArray(data?.ledger) ? data.ledger : []), [data?.ledger])
  const monthlySeries = useMemo(
    () => (Array.isArray(data?.monthly_series) ? data.monthly_series : []),
    [data?.monthly_series]
  )
  const categoryBreakdown = useMemo(
    () => (Array.isArray(data?.category_breakdown) ? data.category_breakdown : []),
    [data?.category_breakdown]
  )
  const serviceGroups = useMemo(
    () =>
      Array.isArray(data?.external_service_groups) && data.external_service_groups.length
        ? data.external_service_groups
        : FALLBACK_EXTERNAL_SERVICE_GROUPS,
    [data?.external_service_groups]
  )

  const chartSeries = useMemo(
    () =>
      monthlySeries.map((row) => ({
        month: row.month,
        label: row.label || row.month,
        income: displayCurrency === 'USD' ? Number(row.income_usd || 0) : Number(row.income_try || 0),
        expense: displayCurrency === 'USD' ? Number(row.expense_usd || 0) : Number(row.expense_try || 0),
        net: displayCurrency === 'USD' ? Number(row.net_usd || 0) : Number(row.net_try || 0)
      })),
    [monthlySeries, displayCurrency]
  )

  const filteredQuotas = useMemo(() => {
    if (quotaFilter === 'all') return quotas
    if (quotaFilter === 'alerts') {
      return quotas.filter((q) => q.level === 'warn' || q.level === 'critical' || q.status === 'needs_attention')
    }
    return quotas.filter((q) => q.category === quotaFilter)
  }, [quotas, quotaFilter])

  const availableMonths = useMemo(() => {
    const set = new Set()
    if (data?.selected_month) set.add(data.selected_month)
    for (const m of monthlySeries) {
      if (m?.month) set.add(m.month)
    }
    for (const e of ledger) {
      const ym = String(e?.entry_date || '').slice(0, 7)
      if (/^\d{4}-\d{2}$/.test(ym)) set.add(ym)
    }
    return [...set].sort((a, b) => b.localeCompare(a))
  }, [data?.selected_month, monthlySeries, ledger])

  const filteredLedger = useMemo(() => {
    return ledger.filter((e) => {
      if (ledgerTypeFilter !== 'all' && e.entry_type !== ledgerTypeFilter) return false
      if (ledgerCategoryFilter !== 'all' && e.category !== ledgerCategoryFilter) return false
      if (ledgerMonthFilter !== 'all' && !String(e.entry_date || '').startsWith(ledgerMonthFilter)) return false
      return true
    })
  }, [ledger, ledgerTypeFilter, ledgerCategoryFilter, ledgerMonthFilter])

  const liveMeta = data?.live_ads?.meta || null
  const liveGoogle = data?.live_ads?.google || null

  const kpiCards = [
    {
      label: 'Toplam Gider',
      value: formatCurrency(totals?.total_expense, displayCurrency),
      sub: 'Reklam + Abonelik + Defter',
      color: 'warning.main',
      icon: <TrendingDownIcon fontSize="small" sx={{ color: 'warning.main' }} />
    },
    {
      label: 'Toplam Gelir',
      value: formatCurrency(totals?.total_income, displayCurrency),
      sub: 'Sponsorluk & İçerik Geliri',
      color: 'success.main',
      icon: <TrendingUpIcon fontSize="small" sx={{ color: 'success.main' }} />
    },
    {
      label: 'Net Nakit Akışı',
      value: formatCurrency(totals?.net_cashflow, displayCurrency),
      sub: 'Gelir − Gider',
      color: Number(totals?.net_cashflow || 0) >= 0 ? 'success.main' : 'error.main',
      icon: <SavingsOutlinedIcon fontSize="small" sx={{ color: 'primary.main' }} />
    },
    {
      label: 'Aylık Sabit Yük',
      value: formatCurrency(totals?.monthly_fixed, displayCurrency),
      sub: `${data?.summary?.active_subscriptions_count ?? 0} aktif abonelik`,
      color: 'text.primary',
      icon: <SubscriptionsOutlinedIcon fontSize="small" sx={{ color: 'secondary.main' }} />
    },
    {
      label: 'Canlı Reklam Harcaması',
      value: formatCurrency(totals?.ad_spend, displayCurrency),
      sub: `Meta ${formatCurrency(liveMeta?.amount_spent_usd ?? 0, 'USD')} · Google ${formatCurrency(liveGoogle?.total_spend_try ?? 0, 'TRY')}`,
      color: 'text.primary',
      icon: <CampaignIcon fontSize="small" sx={{ color: 'primary.main' }} />
    }
  ]

  // CSV Export (UTF-8 BOM)
  const handleExportCsv = () => {
    const lines = [
      ['Kayıt Tipi', 'Tarih / Döngü', 'Kategori', 'Başlık / Servis', 'Platform / Sağlayıcı', 'Tutar', 'Para Birimi', 'Durum', 'Not'].map(escapeCsvCell).join(',')
    ]
    for (const e of ledger) {
      lines.push(
        [
          e.entry_type === 'income' ? 'Gelir' : 'Gider',
          e.entry_date || '',
          LEDGER_CATEGORY_LABELS[e.category] || e.category || '',
          e.title || '',
          e.platform || '',
          e.amount ?? 0,
          e.currency || 'TRY',
          'Defter',
          e.notes || ''
        ].map(escapeCsvCell).join(',')
      )
    }
    for (const s of subscriptions) {
      lines.push(
        [
          'Abonelik',
          BILLING_CYCLE_LABELS[s.billing_cycle] || s.billing_cycle || '',
          SUB_CATEGORY_LABELS[s.category] || s.category || '',
          `${s.name}${s.plan_name ? ` (${s.plan_name})` : ''}`,
          s.provider || '',
          s.amount ?? 0,
          s.currency || 'TRY',
          STATUS_META[s.status]?.label || s.status || '',
          s.notes || ''
        ].map(escapeCsvCell).join(',')
      )
    }
    const blob = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `pinset-finans-${data?.selected_month || 'rapor'}.csv`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    onNotify?.('Finans ve abonelik CSV raporu indirildi.', 'success')
  }

  // Entry handlers
  const openAddEntry = () => {
    setEntryForm(createEmptyEntryForm())
    setEntryDialogOpen(true)
  }

  const openEditEntry = (entry) => {
    setEntryForm({
      id: entry.id || '',
      entry_type: entry.entry_type || 'expense',
      category: entry.category || 'diger',
      title: entry.title || '',
      platform: entry.platform || '',
      amount: String(entry.amount ?? ''),
      currency: entry.currency || 'TRY',
      entry_date: entry.entry_date || getTodayTrtDateKey(0) || '2026-12-20',
      notes: entry.notes || ''
    })
    setEntryDialogOpen(true)
  }

  const handleSaveEntry = async () => {
    const title = entryForm.title.trim()
    const amount = Number(entryForm.amount)
    if (!title) {
      onNotify?.('Lütfen bir kayıt başlığı girin.', 'warning')
      return
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      onNotify?.('Tutar 0’dan büyük geçerli bir sayı olmalıdır.', 'warning')
      return
    }
    setEntryBusy(true)
    try {
      const payload = {
        action: entryForm.id ? 'update_entry' : 'add_entry',
        ...(entryForm.id ? { id: entryForm.id } : {}),
        entry_type: entryForm.entry_type,
        category: entryForm.category,
        title,
        platform: entryForm.platform.trim(),
        amount,
        currency: entryForm.currency,
        entry_date: entryForm.entry_date,
        notes: entryForm.notes.trim()
      }
      await mutateFinance(payload)
      setEntryDialogOpen(false)
      onNotify?.(entryForm.id ? 'Kayıt güncellendi.' : 'Yeni gelir/gider kaydı eklendi.', 'success')
      await onRefresh?.()
    } catch (e) {
      onNotify?.(e.message || 'Kayıt kaydedilemedi.', 'error')
    } finally {
      setEntryBusy(false)
    }
  }

  const handleDeleteEntry = (entry) => {
    const run = async () => {
      await mutateFinance({ action: 'delete_entry', id: entry.id })
      onNotify?.('Defter kaydı silindi.', 'info')
      await onRefresh?.()
    }
    if (onConfirm) {
      onConfirm({
        title: 'Defter Kaydını Sil',
        message: `"${entry.title}" (${formatCurrency(entry.amount, entry.currency)}) kaydı kalıcı olarak silinsin mi?`,
        confirmLabel: 'Sil',
        danger: true,
        onConfirm: run
      })
    } else {
      run().catch((e) => onNotify?.(e.message || 'Kayıt silinemedi.', 'error'))
    }
  }

  // Subscription handlers
  const openAddSub = () => {
    setSubForm(createEmptySubForm())
    setSubDialogOpen(true)
  }

  const openEditSub = (sub) => {
    setSubForm({
      id: sub.id || '',
      name: sub.name || '',
      provider: sub.provider || '',
      category: sub.category || 'altyapi',
      plan_name: sub.plan_name || '',
      billing_cycle: sub.billing_cycle || 'monthly',
      amount: String(sub.amount ?? 0),
      currency: sub.currency || 'TRY',
      status: sub.status || 'active',
      renewal_date: sub.renewal_date || '',
      console_url: sub.console_url || '',
      quota_label: sub.quota_label || '',
      quota_limit: sub.quota_limit !== null && sub.quota_limit !== undefined ? String(sub.quota_limit) : '',
      quota_unit: sub.quota_unit || '',
      notes: sub.notes || ''
    })
    setSubDialogOpen(true)
  }

  const handleSaveSub = async () => {
    const name = subForm.name.trim()
    const amount = Number(subForm.amount || 0)
    if (!name) {
      onNotify?.('Abonelik / platform adı zorunludur.', 'warning')
      return
    }
    if (!Number.isFinite(amount) || amount < 0) {
      onNotify?.('Tutar 0 veya daha büyük olmalıdır.', 'warning')
      return
    }
    if (subForm.console_url.trim() && !isSafeHttps(subForm.console_url)) {
      onNotify?.('Konsol bağlantısı geçerli bir https:// adresi olmalıdır.', 'warning')
      return
    }
    setSubBusy(true)
    try {
      const payload = {
        action: 'upsert_subscription',
        ...(subForm.id ? { id: subForm.id } : {}),
        name,
        provider: subForm.provider.trim(),
        category: subForm.category,
        plan_name: subForm.plan_name.trim(),
        billing_cycle: subForm.billing_cycle,
        amount,
        currency: subForm.currency,
        status: subForm.status,
        renewal_date: subForm.renewal_date.trim() || null,
        console_url: subForm.console_url.trim(),
        quota_label: subForm.quota_label.trim(),
        quota_limit: subForm.quota_limit.trim() !== '' ? Number(subForm.quota_limit) : null,
        quota_unit: subForm.quota_unit.trim(),
        notes: subForm.notes.trim()
      }
      await mutateFinance(payload)
      setSubDialogOpen(false)
      onNotify?.(subForm.id ? 'Abonelik güncellendi.' : 'Yeni abonelik eklendi.', 'success')
      await onRefresh?.()
    } catch (e) {
      onNotify?.(e.message || 'Abonelik kaydedilemedi.', 'error')
    } finally {
      setSubBusy(false)
    }
  }

  const handleDeleteSub = (sub) => {
    const run = async () => {
      await mutateFinance({ action: 'delete_subscription', id: sub.id })
      onNotify?.('Abonelik kaydı silindi.', 'info')
      await onRefresh?.()
    }
    if (onConfirm) {
      onConfirm({
        title: 'Aboneliği Sil',
        message: `"${sub.name}" aboneliği listeden kalıcı olarak silinsin mi?`,
        confirmLabel: 'Sil',
        danger: true,
        onConfirm: run
      })
    } else {
      run().catch((e) => onNotify?.(e.message || 'Abonelik silinemedi.', 'error'))
    }
  }

  // Settings / Manual Meter handlers
  const openRateDialog = () => {
    setSettingsDialog({
      mode: 'rate',
      title: 'USD / TRY Kurunu Güncelle',
      value: String(usdTryRate)
    })
  }

  const openMeterDialog = (quota) => {
    const key = quota.editable_key
    if (!key) return
    const meta = MANUAL_METER_META[key] || { label: quota.name, helper: quota.detail }
    const currentMeters = settings.manual_meters || {}
    setSettingsDialog({
      mode: 'meter',
      title: `${quota.name} — Kullanımı Güncelle`,
      key,
      label: meta.label,
      helper: meta.helper,
      value: String(currentMeters[key] ?? quota.used ?? 0),
      companionKey: meta.companionKey || '',
      companionLabel: meta.companionLabel || '',
      companionHelper: meta.companionHelper || '',
      companionValue: meta.companionKey ? String(currentMeters[meta.companionKey] ?? '') : ''
    })
  }

  const handleSaveSettings = async () => {
    if (!settingsDialog) return
    setSettingsBusy(true)
    try {
      if (settingsDialog.mode === 'rate') {
        const rate = Number(settingsDialog.value)
        if (!Number.isFinite(rate) || rate < 1 || rate > 1000) {
          onNotify?.('Kur 1 ile 1000 arasında geçerli bir sayı olmalıdır.', 'warning')
          return
        }
        await mutateFinance({ action: 'update_settings', usd_try_rate: rate })
        onNotify?.(`USD/TRY kuru ₺${rate.toFixed(2)} olarak güncellendi.`, 'success')
      } else {
        const val = Number(settingsDialog.value)
        if (!Number.isFinite(val) || val < 0) {
          onNotify?.('Sayaç değeri 0 veya daha büyük olmalıdır.', 'warning')
          return
        }
        const manual_meters = { [settingsDialog.key]: val }
        if (settingsDialog.companionKey && settingsDialog.companionValue !== '') {
          const comp = Number(settingsDialog.companionValue)
          if (!Number.isFinite(comp) || comp < 0) {
            onNotify?.('Ek sayaç değeri 0 veya daha büyük olmalıdır.', 'warning')
            return
          }
          manual_meters[settingsDialog.companionKey] = comp
        }
        await mutateFinance({ action: 'update_settings', manual_meters })
        onNotify?.('Kullanım sayacı güncellendi.', 'success')
      }
      setSettingsDialog(null)
      await onRefresh?.()
    } catch (e) {
      onNotify?.(e.message || 'Ayarlar güncellenemedi.', 'error')
    } finally {
      setSettingsBusy(false)
    }
  }

  return (
    <Stack spacing={2.5} sx={{ minWidth: 0, width: '100%' }}>
      {/* Header & Controls */}
      <Stack
        direction={{ xs: 'column', lg: 'row' }}
        spacing={1.5}
        sx={{ justifyContent: 'space-between', alignItems: { xs: 'stretch', lg: 'center' } }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="overline" color="primary" sx={{ fontWeight: 800, display: 'block', lineHeight: 1.3 }}>
            Finans, Maliyet &amp; Kullanım Limitleri
          </Typography>
          <Typography variant="h6" sx={{ overflowWrap: 'break-word' }}>
            Gelir-Gider, Abonelikler &amp; Kota Radarı
          </Typography>
        </Box>

        <Stack
          direction="row"
          spacing={1}
          useFlexGap
          sx={{ flexWrap: 'wrap', alignItems: 'center' }}
        >
          <ToggleButtonGroup
            size="small"
            exclusive
            value={displayCurrency}
            onChange={(_, next) => next && setDisplayCurrency(next)}
            aria-label="Görüntüleme para birimi"
            sx={{ '& .MuiToggleButton-root': { minHeight: 44, px: 1.5, fontWeight: 750 } }}
          >
            <ToggleButton value="TRY">TRY (₺)</ToggleButton>
            <ToggleButton value="USD">USD ($)</ToggleButton>
          </ToggleButtonGroup>

          <Chip
            icon={<CurrencyExchangeIcon sx={{ fontSize: 16 }} />}
            label={`1 USD = ₺${usdTryRate.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
            variant="outlined"
            color="primary"
            clickable={effectiveOwner}
            onClick={effectiveOwner ? openRateDialog : undefined}
            title={effectiveOwner ? 'USD/TRY kurunu düzenlemek için tıklayın' : undefined}
            sx={{ minHeight: 44, px: 0.5, borderRadius: 2.5 }}
          />

          <Button
            variant="outlined"
            disabled={loading}
            startIcon={loading ? <CircularProgress size={16} color="inherit" /> : <RefreshIcon />}
            onClick={() => onRefresh?.()}
            sx={{ minHeight: 44 }}
          >
            Yenile
          </Button>

          <Button
            variant="outlined"
            startIcon={<DownloadOutlinedIcon />}
            onClick={handleExportCsv}
            sx={{ minHeight: 44 }}
          >
            CSV İndir
          </Button>

          {effectiveOwner && (
            <>
              <Button
                variant="contained"
                startIcon={<AddIcon />}
                onClick={openAddEntry}
                sx={{ minHeight: 44 }}
              >
                Gelir / Gider Ekle
              </Button>
              <Button
                variant="outlined"
                color="secondary"
                startIcon={<SubscriptionsOutlinedIcon />}
                onClick={openAddSub}
                sx={{ minHeight: 44 }}
              >
                Abonelik Ekle
              </Button>
            </>
          )}
        </Stack>
      </Stack>

      {error && (
        <Alert severity="error" variant="outlined">
          {error}
        </Alert>
      )}

      {/* Loading skeleton when first loading */}
      {loading && !data ? (
        <Paper variant="outlined" sx={{ p: 4, borderRadius: 3, textAlign: 'center' }}>
          <CircularProgress size={28} />
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
            Canlı kotalar, reklam bakiyeleri ve finans defteri yükleniyor...
          </Typography>
        </Paper>
      ) : (
        <>
          {/* Top Alert Strip — Limit & Balance Warnings */}
          {alerts.length > 0 && (
            <Stack spacing={1}>
              {alerts.map((al) => (
                <Alert
                  key={al.id || al.title}
                  severity={al.severity === 'error' || al.level === 'critical' ? 'error' : 'warning'}
                  variant="outlined"
                  icon={
                    al.severity === 'error' || al.level === 'critical' ? (
                      <ErrorOutlinedIcon fontSize="small" />
                    ) : (
                      <WarningAmberIcon fontSize="small" />
                    )
                  }
                  sx={{
                    alignItems: 'center',
                    '& .MuiAlert-message': { width: '100%' }
                  }}
                >
                  <Stack
                    direction={{ xs: 'column', sm: 'row' }}
                    spacing={1}
                    sx={{ justifyContent: 'space-between', alignItems: { xs: 'stretch', sm: 'center' }, width: '100%' }}
                  >
                    <Box sx={{ minWidth: 0 }}>
                      <Stack direction="row" spacing={0.75} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                        <Typography variant="subtitle2" sx={{ fontWeight: 750 }}>
                          {al.title}
                        </Typography>
                        {al.pct !== null && al.pct !== undefined && (
                          <Chip
                            size="small"
                            color={al.level === 'critical' ? 'error' : 'warning'}
                            label={`%${Math.round(Number(al.pct))}`}
                            sx={{ height: 20, fontSize: '0.7rem' }}
                          />
                        )}
                      </Stack>
                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', overflowWrap: 'break-word' }}>
                        {al.detail}
                      </Typography>
                    </Box>
                    {isSafeHttps(al.console_url) && (
                      <Button
                        size="small"
                        variant="outlined"
                        color={al.level === 'critical' ? 'error' : 'warning'}
                        component="a"
                        href={al.console_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        endIcon={<OpenInNewIcon sx={{ fontSize: 15 }} />}
                        sx={{ minHeight: 44, flexShrink: 0 }}
                      >
                        Konsola Git
                      </Button>
                    )}
                  </Stack>
                </Alert>
              ))}
            </Stack>
          )}

          {/* 5 Financial Summary KPI Cards */}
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
            {kpiCards.map((card, idx) => (
              <Paper
                key={card.label}
                variant="outlined"
                sx={{
                  p: 1.5,
                  borderRadius: 2.5,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 0.4,
                  minWidth: 0,
                  gridColumn: idx === 4 ? { xs: '1 / -1', sm: 'auto' } : 'auto'
                }}
              >
                <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, overflowWrap: 'break-word' }}>
                    {card.label}
                  </Typography>
                  {card.icon}
                </Stack>
                <Typography
                  variant="h5"
                  sx={{
                    color: card.color,
                    fontSize: { xs: '1.25rem', sm: '1.45rem' },
                    lineHeight: 1.15,
                    overflowWrap: 'anywhere'
                  }}
                >
                  {card.value}
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem', overflowWrap: 'break-word' }}>
                  {card.sub}
                </Typography>
              </Paper>
            ))}
          </Box>

          {/* Quota & Limit Radar Grid */}
          <Paper variant="outlined" sx={{ p: { xs: 1.75, sm: 2.5 }, borderRadius: 3 }}>
            <Stack
              direction={{ xs: 'column', md: 'row' }}
              spacing={1.25}
              sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', md: 'center' }, mb: 1.75 }}
            >
              <Box>
                <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
                  <SpeedOutlinedIcon fontSize="small" color="primary" />
                  <Typography variant="overline" color="primary" sx={{ fontWeight: 800 }}>
                    Kullanım Hakları &amp; Limit Radarı
                  </Typography>
                </Stack>
                <Typography variant="h6">Platform Kotaları ({quotas.length})</Typography>
              </Box>
              <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: 'wrap' }}>
                {QUOTA_FILTER_OPTIONS.map((opt) => {
                  const active = quotaFilter === opt.key
                  return (
                    <Chip
                      key={opt.key}
                      clickable
                      size="small"
                      color={active ? (opt.key === 'alerts' ? 'warning' : 'primary') : 'default'}
                      variant={active ? 'filled' : 'outlined'}
                      label={opt.key === 'alerts' ? `${opt.label} (${alerts.length})` : opt.label}
                      onClick={() => setQuotaFilter(opt.key)}
                      sx={{ minHeight: 36, px: 0.5 }}
                    />
                  )
                })}
              </Stack>
            </Stack>

            {filteredQuotas.length === 0 ? (
              <Typography variant="body2" color="text.secondary" sx={{ py: 2, textAlign: 'center' }}>
                Bu kategoride gösterilecek kota kaydı yok.
              </Typography>
            ) : (
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: {
                    xs: '1fr',
                    md: 'repeat(2, minmax(0, 1fr))',
                    lg: 'repeat(3, minmax(0, 1fr))'
                  },
                  gap: 1.5
                }}
              >
                {filteredQuotas.map((q) => {
                  const srcMeta = SOURCE_META[q.source] || SOURCE_META.tracked
                  const barColor =
                    q.level === 'critical' ? 'error' : q.level === 'warn' ? 'warning' : 'success'
                  const pctNum = q.pct !== null && q.pct !== undefined ? Math.min(100, Math.max(0, Number(q.pct))) : 0
                  const hasPct = q.pct !== null && q.pct !== undefined && Number.isFinite(Number(q.pct))
                  return (
                    <Paper
                      key={q.id}
                      variant="outlined"
                      sx={{
                        p: 1.75,
                        borderRadius: 2.5,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 1,
                        minWidth: 0,
                        borderColor:
                          q.level === 'critical'
                            ? 'error.main'
                            : q.level === 'warn'
                              ? 'warning.main'
                              : undefined
                      }}
                    >
                      <Stack direction="row" spacing={1} sx={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                        <Box sx={{ minWidth: 0 }}>
                          <Typography variant="subtitle2" sx={{ fontWeight: 750, overflowWrap: 'break-word' }}>
                            {q.name}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {q.provider}
                          </Typography>
                        </Box>
                        <Stack direction="row" spacing={0.5} sx={{ flexShrink: 0 }}>
                          <Chip
                            size="small"
                            color={srcMeta.color}
                            variant={q.source === 'live' ? 'filled' : 'outlined'}
                            label={srcMeta.label}
                            sx={{ height: 22, fontSize: '0.7rem' }}
                          />
                          {q.level === 'critical' ? (
                            <Chip size="small" color="error" label="Kritik" sx={{ height: 22, fontSize: '0.7rem' }} />
                          ) : q.level === 'warn' ? (
                            <Chip size="small" color="warning" label="Dikkat" sx={{ height: 22, fontSize: '0.7rem' }} />
                          ) : (
                            <CheckCircleOutlinedIcon fontSize="small" color="success" sx={{ fontSize: 18, mt: 0.2 }} />
                          )}
                        </Stack>
                      </Stack>

                      <Box>
                        <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'baseline', mb: 0.5, gap: 1 }}>
                          <Typography variant="body2" sx={{ fontWeight: 750 }}>
                            {formatQuotaNumber(q.used, q.unit)} / {formatQuotaNumber(q.limit, q.unit)}
                            {q.unit && q.unit !== 'TRY' && q.unit !== 'USD' ? ` ${q.unit}` : ''}
                          </Typography>
                          <Typography variant="caption" color={`${barColor}.main`} sx={{ fontWeight: 800 }}>
                            {hasPct ? `%${Number(q.pct).toFixed(1).replace('.0', '')}` : '—'}
                          </Typography>
                        </Stack>
                        <LinearProgress
                          variant="determinate"
                          color={barColor}
                          value={hasPct ? pctNum : 0}
                          sx={{ height: 8, borderRadius: 99 }}
                          slotProps={{
                            bar: { style: { borderRadius: 99 } }
                          }}
                        />
                        {q.remaining !== null && q.remaining !== undefined && (
                          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.45 }}>
                            Kalan hak: <strong>{formatQuotaNumber(q.remaining, q.unit)}</strong>
                            {q.unit && q.unit !== 'TRY' && q.unit !== 'USD' ? ` ${q.unit}` : ''}
                          </Typography>
                        )}
                      </Box>

                      <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: 'break-word', lineHeight: 1.45 }}>
                        {q.detail}
                      </Typography>

                      <Stack
                        direction="row"
                        spacing={0.75}
                        useFlexGap
                        sx={{ mt: 'auto', pt: 0.5, flexWrap: 'wrap' }}
                      >
                        {effectiveOwner && q.editable_key && (
                          <Button
                            size="small"
                            variant="outlined"
                            startIcon={<TuneOutlinedIcon sx={{ fontSize: 16 }} />}
                            onClick={() => openMeterDialog(q)}
                            sx={{ minHeight: 44, flex: { xs: '1 1 auto', sm: '0 0 auto' } }}
                          >
                            Kullanımı Güncelle
                          </Button>
                        )}
                        {isSafeHttps(q.console_url) && (
                          <Button
                            size="small"
                            variant="outlined"
                            color="inherit"
                            component="a"
                            href={q.console_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            endIcon={<OpenInNewIcon sx={{ fontSize: 15 }} />}
                            sx={{ minHeight: 44, borderColor: 'divider', flex: { xs: '1 1 auto', sm: '0 0 auto' } }}
                          >
                            Konsol
                          </Button>
                        )}
                      </Stack>
                    </Paper>
                  )
                })}
              </Box>
            )}
          </Paper>

          {/* Charts: 6-Month P&L + Category Breakdown */}
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', lg: '7fr 5fr' },
              gap: 2
            }}
          >
            <Paper variant="outlined" sx={{ p: { xs: 1.75, sm: 2.5 }, borderRadius: 3, minWidth: 0 }}>
              <Typography variant="overline" color="primary" sx={{ fontWeight: 800 }}>
                6 Aylık Akış ({displayCurrency})
              </Typography>
              <Typography variant="h6" sx={{ mb: 1.5 }}>
                Gelir vs Gider Trendi
              </Typography>
              {chartSeries.length === 0 ? (
                <Typography variant="body2" color="text.secondary">
                  Henüz aylık grafik verisi oluşmadı.
                </Typography>
              ) : (
                <Box sx={{ width: '100%', height: 260, minWidth: 0 }}>
                  {chartsReady !== false ? (
                    <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={260}>
                      <ComposedChart data={chartSeries} margin={CHART_MARGIN}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--mui-palette-divider)" />
                        <XAxis dataKey="label" stroke="var(--mui-palette-text-secondary)" fontSize={12} />
                        <YAxis
                          stroke="var(--mui-palette-text-secondary)"
                          fontSize={12}
                          tickFormatter={(v) => (displayCurrency === 'USD' ? `$${v}` : `₺${v}`)}
                        />
                        <RechartsTooltip contentStyle={TOOLTIP_STYLE} />
                        <Legend wrapperStyle={{ fontSize: 12 }} />
                        <Bar dataKey="income" name="Gelir" fill="#78ad52" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="expense" name="Gider" fill="#d97d38" radius={[4, 4, 0, 0]} />
                        <Line type="monotone" dataKey="net" name="Net" stroke="#f3bc74" strokeWidth={2.5} dot={{ r: 3 }} />
                      </ComposedChart>
                    </ResponsiveContainer>
                  ) : (
                    <Box sx={{ width: '100%', height: 260 }} />
                  )}
                </Box>
              )}
            </Paper>

            <Paper variant="outlined" sx={{ p: { xs: 1.75, sm: 2.5 }, borderRadius: 3, minWidth: 0 }}>
              <Typography variant="overline" color="primary" sx={{ fontWeight: 800 }}>
                Dağılım
              </Typography>
              <Typography variant="h6" sx={{ mb: 1.5 }}>
                Kategori Kırılımı
              </Typography>
              {categoryBreakdown.length === 0 ? (
                <Typography variant="body2" color="text.secondary">
                  Deftere gelir veya gider eklendikçe kategori dağılımı burada görünür.
                </Typography>
              ) : (
                <Stack spacing={1.5}>
                  {categoryBreakdown.map((item) => {
                    const amt = displayCurrency === 'USD' ? item.amount_usd : item.amount_try
                    const pct = Math.min(100, Math.max(0, Number(item.share_pct || 0)))
                    const isInc = item.entry_type === 'income'
                    return (
                      <Box key={`${item.entry_type}-${item.category}`}>
                        <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', gap: 1, mb: 0.4 }}>
                          <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', minWidth: 0 }}>
                            <Chip
                              size="small"
                              color={isInc ? 'success' : 'warning'}
                              variant="outlined"
                              label={isInc ? 'Gelir' : 'Gider'}
                              sx={{ height: 20, fontSize: '0.68rem' }}
                            />
                            <Typography variant="body2" sx={{ fontWeight: 700, overflowWrap: 'break-word' }}>
                              {item.label || LEDGER_CATEGORY_LABELS[item.category] || item.category}
                            </Typography>
                          </Stack>
                          <Typography variant="body2" sx={{ fontWeight: 750, whiteSpace: 'nowrap' }}>
                            {formatCurrency(amt, displayCurrency)} ({pct.toFixed(0)}%)
                          </Typography>
                        </Stack>
                        <LinearProgress
                          variant="determinate"
                          color={isInc ? 'success' : 'warning'}
                          value={pct}
                          sx={{ height: 7, borderRadius: 99 }}
                        />
                      </Box>
                    )
                  })}
                </Stack>
              )}
            </Paper>
          </Box>

          {/* Platform Subscriptions & Fixed Costs (Full CRUD) */}
          <Paper variant="outlined" sx={{ p: { xs: 1.75, sm: 2.5 }, borderRadius: 3 }}>
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              spacing={1.25}
              sx={{ justifyContent: 'space-between', alignItems: { xs: 'stretch', sm: 'center' }, mb: 1.75 }}
            >
              <Box>
                <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
                  <SubscriptionsOutlinedIcon fontSize="small" color="primary" />
                  <Typography variant="overline" color="primary" sx={{ fontWeight: 800 }}>
                    Sabit Maliyetler
                  </Typography>
                </Stack>
                <Typography variant="h6">Platform Abonelikleri ({subscriptions.length})</Typography>
              </Box>
              {effectiveOwner && (
                <Button
                  variant="outlined"
                  startIcon={<AddIcon />}
                  onClick={openAddSub}
                  sx={{ minHeight: 44 }}
                >
                  Abonelik Ekle
                </Button>
              )}
            </Stack>

            {subscriptions.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                Kayıtlı abonelik bulunamadı.
              </Typography>
            ) : (
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' },
                  gap: 1.25
                }}
              >
                {subscriptions.map((sub) => {
                  const stMeta = STATUS_META[sub.status] || STATUS_META.free
                  const amtDisplay =
                    sub.billing_cycle === 'free' && Number(sub.amount || 0) === 0
                      ? 'Ücretsiz'
                      : `${formatCurrency(sub.amount, sub.currency || 'TRY')} · ${BILLING_CYCLE_LABELS[sub.billing_cycle] || sub.billing_cycle}`
                  return (
                    <Paper
                      key={sub.id}
                      variant="outlined"
                      sx={{
                        p: 1.75,
                        borderRadius: 2,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 0.75,
                        minWidth: 0
                      }}
                    >
                      <Stack direction="row" spacing={1} sx={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                        <Box sx={{ minWidth: 0 }}>
                          <Typography variant="subtitle2" sx={{ fontWeight: 750, overflowWrap: 'break-word' }}>
                            {sub.name}
                          </Typography>
                          <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                            {[sub.provider, sub.plan_name, SUB_CATEGORY_LABELS[sub.category]].filter(Boolean).join(' · ')}
                          </Typography>
                        </Box>
                        <Chip
                          size="small"
                          color={stMeta.color}
                          variant={sub.status === 'free' ? 'outlined' : 'filled'}
                          label={stMeta.label}
                          sx={{ height: 22, flexShrink: 0 }}
                        />
                      </Stack>

                      <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
                        <Typography variant="body2" color="primary" sx={{ fontWeight: 800 }}>
                          {amtDisplay}
                        </Typography>
                        {sub.renewal_date && (
                          <Chip
                            size="small"
                            variant="outlined"
                            label={`Yenileme: ${sub.renewal_date}`}
                            sx={{ height: 22, fontSize: '0.7rem' }}
                          />
                        )}
                      </Stack>

                      {sub.notes && (
                        <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: 'break-word' }}>
                          {sub.notes}
                        </Typography>
                      )}

                      <Stack direction="row" spacing={0.75} useFlexGap sx={{ mt: 'auto', pt: 0.5, flexWrap: 'wrap' }}>
                        {isSafeHttps(sub.console_url) && (
                          <Button
                            size="small"
                            variant="outlined"
                            color="inherit"
                            component="a"
                            href={sub.console_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            endIcon={<OpenInNewIcon sx={{ fontSize: 15 }} />}
                            sx={{ minHeight: 44, borderColor: 'divider' }}
                          >
                            Konsol
                          </Button>
                        )}
                        {effectiveOwner && (
                          <>
                            <Button
                              size="small"
                              variant="outlined"
                              startIcon={<EditOutlinedIcon sx={{ fontSize: 16 }} />}
                              onClick={() => openEditSub(sub)}
                              sx={{ minHeight: 44 }}
                            >
                              Düzenle
                            </Button>
                            <Button
                              size="small"
                              variant="outlined"
                              color="error"
                              startIcon={<DeleteOutlinedIcon sx={{ fontSize: 16 }} />}
                              onClick={() => handleDeleteSub(sub)}
                              sx={{ minHeight: 44 }}
                            >
                              Sil
                            </Button>
                          </>
                        )}
                      </Stack>
                    </Paper>
                  )
                })}
              </Box>
            )}
          </Paper>

          {/* General Income & Expense Ledger (Full CRUD) */}
          <Paper variant="outlined" sx={{ p: { xs: 1.75, sm: 2.5 }, borderRadius: 3 }}>
            <Stack
              direction={{ xs: 'column', md: 'row' }}
              spacing={1.25}
              sx={{ justifyContent: 'space-between', alignItems: { xs: 'stretch', md: 'center' }, mb: 1.75 }}
            >
              <Box>
                <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
                  <ReceiptLongOutlinedIcon fontSize="small" color="primary" />
                  <Typography variant="overline" color="primary" sx={{ fontWeight: 800 }}>
                    Kasa &amp; Harcama Kayıtları
                  </Typography>
                </Stack>
                <Typography variant="h6">Genel Gelir &amp; Gider Defteri ({filteredLedger.length})</Typography>
              </Box>
              {effectiveOwner && (
                <Button
                  variant="contained"
                  startIcon={<AddIcon />}
                  onClick={openAddEntry}
                  sx={{ minHeight: 44 }}
                >
                  Gelir / Gider Ekle
                </Button>
              )}
            </Stack>

            {/* Ledger Filters */}
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              spacing={1}
              useFlexGap
              sx={{ mb: 2, alignItems: { xs: 'stretch', sm: 'center' }, flexWrap: 'wrap' }}
            >
              <ToggleButtonGroup
                size="small"
                exclusive
                value={ledgerTypeFilter}
                onChange={(_, v) => v && setLedgerTypeFilter(v)}
                aria-label="Gelir gider tipi filtresi"
                sx={{ '& .MuiToggleButton-root': { minHeight: 44, px: 1.5, fontWeight: 700, flex: { xs: 1, sm: 'unset' } } }}
              >
                <ToggleButton value="all">Tümü</ToggleButton>
                <ToggleButton value="expense">Gider</ToggleButton>
                <ToggleButton value="income">Gelir</ToggleButton>
              </ToggleButtonGroup>

              <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 180 } }}>
                <InputLabel>Kategori</InputLabel>
                <Select
                  label="Kategori"
                  value={ledgerCategoryFilter}
                  onChange={(e) => setLedgerCategoryFilter(e.target.value)}
                  sx={{ minHeight: 44 }}
                >
                  <MenuItem value="all">Tüm Kategoriler</MenuItem>
                  {Object.entries(LEDGER_CATEGORY_LABELS).map(([k, label]) => (
                    <MenuItem key={k} value={k}>
                      {label}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>

              <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 150 } }}>
                <InputLabel>Ay</InputLabel>
                <Select
                  label="Ay"
                  value={ledgerMonthFilter}
                  onChange={(e) => setLedgerMonthFilter(e.target.value)}
                  sx={{ minHeight: 44 }}
                >
                  <MenuItem value="all">Tüm Aylar</MenuItem>
                  {availableMonths.map((ym) => (
                    <MenuItem key={ym} value={ym}>
                      {ym}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Stack>

            {filteredLedger.length === 0 ? (
              <Paper variant="outlined" sx={{ p: 3, borderRadius: 2, textAlign: 'center' }}>
                <Typography variant="body2" color="text.secondary">
                  Bu filtreye uygun gelir veya gider kaydı bulunamadı.
                </Typography>
              </Paper>
            ) : isMobile ? (
              /* Mobile Card Rows (Zero Horizontal Table Overflow) */
              <Stack spacing={1.25}>
                {filteredLedger.map((entry) => {
                  const isInc = entry.entry_type === 'income'
                  return (
                    <Paper key={entry.id} variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
                      <Stack spacing={0.75}>
                        <Stack direction="row" spacing={1} sx={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                          <Stack direction="row" spacing={0.75} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                            <Chip
                              size="small"
                              color={isInc ? 'success' : 'warning'}
                              label={isInc ? 'Gelir' : 'Gider'}
                              sx={{ height: 22 }}
                            />
                            <Chip
                              size="small"
                              variant="outlined"
                              label={LEDGER_CATEGORY_LABELS[entry.category] || entry.category}
                              sx={{ height: 22 }}
                            />
                          </Stack>
                          <Typography
                            variant="subtitle2"
                            sx={{
                              fontWeight: 800,
                              color: isInc ? 'success.main' : 'warning.main',
                              whiteSpace: 'nowrap'
                            }}
                          >
                            {isInc ? '+' : '-'}{formatCurrency(entry.amount, entry.currency || 'TRY')}
                          </Typography>
                        </Stack>

                        <Typography variant="subtitle2" sx={{ fontWeight: 750, overflowWrap: 'break-word' }}>
                          {entry.title}
                        </Typography>

                        <Typography variant="caption" color="text.secondary">
                          {entry.entry_date || '—'}{entry.platform ? ` · ${entry.platform}` : ''}
                        </Typography>

                        {entry.notes && (
                          <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: 'break-word' }}>
                            {entry.notes}
                          </Typography>
                        )}

                        {effectiveOwner && (
                          <Stack direction="row" spacing={1} sx={{ pt: 0.5 }}>
                            <Button
                              size="small"
                              variant="outlined"
                              fullWidth
                              startIcon={<EditOutlinedIcon sx={{ fontSize: 16 }} />}
                              onClick={() => openEditEntry(entry)}
                              sx={{ minHeight: 44 }}
                            >
                              Düzenle
                            </Button>
                            <Button
                              size="small"
                              variant="outlined"
                              color="error"
                              fullWidth
                              startIcon={<DeleteOutlinedIcon sx={{ fontSize: 16 }} />}
                              onClick={() => handleDeleteEntry(entry)}
                              sx={{ minHeight: 44 }}
                            >
                              Sil
                            </Button>
                          </Stack>
                        )}
                      </Stack>
                    </Paper>
                  )
                })}
              </Stack>
            ) : (
              /* Desktop Clean Table */
              <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: 2 }}>
                <Table size="small" aria-label="Gelir ve gider defteri">
                  <TableHead>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 800 }}>Tarih</TableCell>
                      <TableCell sx={{ fontWeight: 800 }}>Tür / Kategori</TableCell>
                      <TableCell sx={{ fontWeight: 800 }}>Açıklama &amp; Platform</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 800 }}>Tutar</TableCell>
                      {effectiveOwner && <TableCell align="right" sx={{ fontWeight: 800 }}>İşlem</TableCell>}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {filteredLedger.map((entry) => {
                      const isInc = entry.entry_type === 'income'
                      return (
                        <TableRow key={entry.id} hover>
                          <TableCell sx={{ whiteSpace: 'nowrap' }}>{entry.entry_date || '—'}</TableCell>
                          <TableCell>
                            <Stack direction="row" spacing={0.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
                              <Chip
                                size="small"
                                color={isInc ? 'success' : 'warning'}
                                label={isInc ? 'Gelir' : 'Gider'}
                                sx={{ height: 22 }}
                              />
                              <Chip
                                size="small"
                                variant="outlined"
                                label={LEDGER_CATEGORY_LABELS[entry.category] || entry.category}
                                sx={{ height: 22 }}
                              />
                            </Stack>
                          </TableCell>
                          <TableCell>
                            <Typography variant="body2" sx={{ fontWeight: 700 }}>
                              {entry.title}
                            </Typography>
                            {(entry.platform || entry.notes) && (
                              <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                                {[entry.platform, entry.notes].filter(Boolean).join(' · ')}
                              </Typography>
                            )}
                          </TableCell>
                          <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                            <Typography
                              variant="body2"
                              sx={{ fontWeight: 800, color: isInc ? 'success.main' : 'warning.main' }}
                            >
                              {isInc ? '+' : '-'}{formatCurrency(entry.amount, entry.currency || 'TRY')}
                            </Typography>
                          </TableCell>
                          {effectiveOwner && (
                            <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                              <IconButton
                                aria-label="Kaydı düzenle"
                                onClick={() => openEditEntry(entry)}
                                sx={{ minWidth: 44, minHeight: 44 }}
                              >
                                <EditOutlinedIcon fontSize="small" />
                              </IconButton>
                              <IconButton
                                aria-label="Kaydı sil"
                                color="error"
                                onClick={() => handleDeleteEntry(entry)}
                                sx={{ minWidth: 44, minHeight: 44 }}
                              >
                                <DeleteOutlinedIcon fontSize="small" />
                              </IconButton>
                            </TableCell>
                          )}
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </Paper>

          {/* Grouped External Services & Profiles Directory */}
          <Paper variant="outlined" sx={{ p: { xs: 1.75, sm: 2.5 }, borderRadius: 3 }}>
            <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
              <PublicOutlinedIcon fontSize="small" color="primary" />
              <Typography variant="overline" color="primary" sx={{ fontWeight: 800 }}>
                Tüm Hesaplar &amp; Konsollar
              </Typography>
            </Stack>
            <Typography variant="h6" sx={{ mb: 2 }}>
              Dış Servisler &amp; Profillerimiz
            </Typography>

            <Stack spacing={2.25} divider={<Divider flexItem />}>
              {serviceGroups.map((grp) => (
                <Box key={grp.category || grp.label}>
                  <Typography variant="overline" color="text.secondary" sx={{ fontWeight: 800, display: 'block', mb: 1 }}>
                    {grp.label}
                  </Typography>
                  <Box
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(3, minmax(0, 1fr))' },
                      gap: 1.25
                    }}
                  >
                    {(grp.items || []).map((svc) => {
                      const stMeta = STATUS_META[svc.status] || STATUS_META.free
                      const links = Array.isArray(svc.links) && svc.links.length
                        ? svc.links.filter((l) => isSafeHttps(l.url))
                        : isSafeHttps(svc.url)
                          ? [{ label: 'Aç', url: svc.url }]
                          : []
                      return (
                        <Paper
                          key={svc.id || svc.name}
                          variant="outlined"
                          sx={{ p: 1.5, borderRadius: 2, display: 'flex', flexDirection: 'column', gap: 0.75, minWidth: 0 }}
                        >
                          <Stack direction="row" spacing={1} sx={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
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
                              color={stMeta.color}
                              variant={svc.status === 'free' ? 'outlined' : 'filled'}
                              label={stMeta.label}
                              sx={{ height: 22, flexShrink: 0 }}
                            />
                          </Stack>
                          {svc.plan && (
                            <Typography variant="caption" color="primary" sx={{ fontWeight: 700 }}>
                              {svc.plan}
                            </Typography>
                          )}
                          {svc.notes && (
                            <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: 'break-word' }}>
                              {svc.notes}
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
                                  sx={{ minHeight: 38, fontSize: '0.76rem', px: 1.25 }}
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
        </>
      )}

      {/* Dialog 1: Add / Edit Ledger Entry */}
      <Dialog
        open={entryDialogOpen}
        onClose={() => !entryBusy && setEntryDialogOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', pr: 1.5 }}>
          <span>{entryForm.id ? 'Gelir / Gider Kaydını Düzenle' : 'Yeni Gelir / Gider Kaydı'}</span>
          <IconButton
            aria-label="Kapat"
            disabled={entryBusy}
            onClick={() => setEntryDialogOpen(false)}
            sx={{ minWidth: 44, minHeight: 44 }}
          >
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          <Stack spacing={1.5} sx={{ pt: 0.5 }}>
            <ToggleButtonGroup
              exclusive
              fullWidth
              value={entryForm.entry_type}
              onChange={(_, v) => v && setEntryForm((f) => ({ ...f, entry_type: v }))}
              sx={{ '& .MuiToggleButton-root': { minHeight: 44, fontWeight: 750 } }}
            >
              <ToggleButton value="expense" color="warning">Gider</ToggleButton>
              <ToggleButton value="income" color="success">Gelir</ToggleButton>
            </ToggleButtonGroup>

            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25}>
              <FormControl size="small" fullWidth>
                <InputLabel>Kategori</InputLabel>
                <Select
                  label="Kategori"
                  value={entryForm.category}
                  onChange={(e) => setEntryForm((f) => ({ ...f, category: e.target.value }))}
                >
                  {Object.entries(LEDGER_CATEGORY_LABELS).map(([k, label]) => (
                    <MenuItem key={k} value={k}>
                      {label}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
              <TextField
                size="small"
                fullWidth
                type="date"
                label="Tarih"
                value={entryForm.entry_date}
                onChange={(e) => setEntryForm((f) => ({ ...f, entry_date: e.target.value }))}
                slotProps={{ inputLabel: { shrink: true } }}
              />
            </Stack>

            <TextField
              size="small"
              fullWidth
              required
              label="Başlık / Açıklama"
              placeholder="Örn: Google Ads YouTube Video bütçesi"
              value={entryForm.title}
              onChange={(e) => setEntryForm((f) => ({ ...f, title: e.target.value }))}
              slotProps={{ htmlInput: { maxLength: 140 } }}
            />

            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25}>
              <TextField
                size="small"
                fullWidth
                required
                type="number"
                label="Tutar"
                value={entryForm.amount}
                onChange={(e) => setEntryForm((f) => ({ ...f, amount: e.target.value }))}
                slotProps={{ htmlInput: { min: 0.01, step: 0.01 } }}
              />
              <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 130 } }}>
                <InputLabel>Para Birimi</InputLabel>
                <Select
                  label="Para Birimi"
                  value={entryForm.currency}
                  onChange={(e) => setEntryForm((f) => ({ ...f, currency: e.target.value }))}
                >
                  <MenuItem value="TRY">TRY (₺)</MenuItem>
                  <MenuItem value="USD">USD ($)</MenuItem>
                </Select>
              </FormControl>
            </Stack>

            <TextField
              size="small"
              fullWidth
              label="Platform / Kaynak (isteğe bağlı)"
              placeholder="Örn: Meta Ads, Google Cloud, Sponsorluk..."
              value={entryForm.platform}
              onChange={(e) => setEntryForm((f) => ({ ...f, platform: e.target.value }))}
              slotProps={{ htmlInput: { maxLength: 80 } }}
            />

            <TextField
              size="small"
              fullWidth
              multiline
              minRows={2}
              label="Not (isteğe bağlı)"
              value={entryForm.notes}
              onChange={(e) => setEntryForm((f) => ({ ...f, notes: e.target.value }))}
              slotProps={{ htmlInput: { maxLength: 400 } }}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 2.5, pb: 2, gap: 1 }}>
          <Button disabled={entryBusy} onClick={() => setEntryDialogOpen(false)} sx={{ minHeight: 44 }}>
            Vazgeç
          </Button>
          <Button
            variant="contained"
            disabled={entryBusy || !entryForm.title.trim() || !entryForm.amount}
            startIcon={entryBusy ? <CircularProgress size={16} color="inherit" /> : undefined}
            onClick={handleSaveEntry}
            sx={{ minHeight: 44 }}
          >
            Kaydet
          </Button>
        </DialogActions>
      </Dialog>

      {/* Dialog 2: Upsert Subscription */}
      <Dialog
        open={subDialogOpen}
        onClose={() => !subBusy && setSubDialogOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', pr: 1.5 }}>
          <span>{subForm.id ? 'Aboneliği Düzenle' : 'Yeni Platform Aboneliği'}</span>
          <IconButton
            aria-label="Kapat"
            disabled={subBusy}
            onClick={() => setSubDialogOpen(false)}
            sx={{ minWidth: 44, minHeight: 44 }}
          >
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          <Stack spacing={1.5} sx={{ pt: 0.5 }}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25}>
              <TextField
                size="small"
                fullWidth
                required
                label="Servis / Abonelik Adı"
                value={subForm.name}
                onChange={(e) => setSubForm((f) => ({ ...f, name: e.target.value }))}
                slotProps={{ htmlInput: { maxLength: 120 } }}
              />
              <TextField
                size="small"
                fullWidth
                label="Sağlayıcı"
                value={subForm.provider}
                onChange={(e) => setSubForm((f) => ({ ...f, provider: e.target.value }))}
                slotProps={{ htmlInput: { maxLength: 80 } }}
              />
            </Stack>

            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25}>
              <FormControl size="small" fullWidth>
                <InputLabel>Kategori</InputLabel>
                <Select
                  label="Kategori"
                  value={subForm.category}
                  onChange={(e) => setSubForm((f) => ({ ...f, category: e.target.value }))}
                >
                  {Object.entries(SUB_CATEGORY_LABELS).map(([k, label]) => (
                    <MenuItem key={k} value={k}>
                      {label}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
              <FormControl size="small" fullWidth>
                <InputLabel>Durum</InputLabel>
                <Select
                  label="Durum"
                  value={subForm.status}
                  onChange={(e) => setSubForm((f) => ({ ...f, status: e.target.value }))}
                >
                  {Object.entries(STATUS_META).map(([k, meta]) => (
                    <MenuItem key={k} value={k}>
                      {meta.label}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Stack>

            <TextField
              size="small"
              fullWidth
              label="Plan Adı"
              placeholder="Örn: Free Tier, Pro Aylık, Tier 1 PAYG"
              value={subForm.plan_name}
              onChange={(e) => setSubForm((f) => ({ ...f, plan_name: e.target.value }))}
              slotProps={{ htmlInput: { maxLength: 100 } }}
            />

            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25}>
              <FormControl size="small" fullWidth>
                <InputLabel>Faturalama Döngüsü</InputLabel>
                <Select
                  label="Faturalama Döngüsü"
                  value={subForm.billing_cycle}
                  onChange={(e) => setSubForm((f) => ({ ...f, billing_cycle: e.target.value }))}
                >
                  {Object.entries(BILLING_CYCLE_LABELS).map(([k, label]) => (
                    <MenuItem key={k} value={k}>
                      {label}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
              <TextField
                size="small"
                fullWidth
                type="number"
                label="Tutar"
                value={subForm.amount}
                onChange={(e) => setSubForm((f) => ({ ...f, amount: e.target.value }))}
                slotProps={{ htmlInput: { min: 0, step: 0.01 } }}
              />
              <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 110 } }}>
                <InputLabel>Birim</InputLabel>
                <Select
                  label="Birim"
                  value={subForm.currency}
                  onChange={(e) => setSubForm((f) => ({ ...f, currency: e.target.value }))}
                >
                  <MenuItem value="TRY">TRY</MenuItem>
                  <MenuItem value="USD">USD</MenuItem>
                </Select>
              </FormControl>
            </Stack>

            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25}>
              <TextField
                size="small"
                fullWidth
                type="date"
                label="Yenileme / Bitiş Tarihi (isteğe bağlı)"
                value={subForm.renewal_date}
                onChange={(e) => setSubForm((f) => ({ ...f, renewal_date: e.target.value }))}
                slotProps={{ inputLabel: { shrink: true } }}
              />
              <TextField
                size="small"
                fullWidth
                label="Konsol URL (https://)"
                value={subForm.console_url}
                onChange={(e) => setSubForm((f) => ({ ...f, console_url: e.target.value }))}
                slotProps={{ htmlInput: { maxLength: 400 } }}
              />
            </Stack>

            <TextField
              size="small"
              fullWidth
              multiline
              minRows={2}
              label="Notlar"
              value={subForm.notes}
              onChange={(e) => setSubForm((f) => ({ ...f, notes: e.target.value }))}
              slotProps={{ htmlInput: { maxLength: 400 } }}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 2.5, pb: 2, gap: 1 }}>
          <Button disabled={subBusy} onClick={() => setSubDialogOpen(false)} sx={{ minHeight: 44 }}>
            Vazgeç
          </Button>
          <Button
            variant="contained"
            disabled={subBusy || !subForm.name.trim()}
            startIcon={subBusy ? <CircularProgress size={16} color="inherit" /> : undefined}
            onClick={handleSaveSub}
            sx={{ minHeight: 44 }}
          >
            Kaydet
          </Button>
        </DialogActions>
      </Dialog>

      {/* Dialog 3: Update USD/TRY Rate or Manual Quota Meter */}
      <Dialog
        open={Boolean(settingsDialog)}
        onClose={() => !settingsBusy && setSettingsDialog(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', pr: 1.5 }}>
          <span>{settingsDialog?.title}</span>
          <IconButton
            aria-label="Kapat"
            disabled={settingsBusy}
            onClick={() => setSettingsDialog(null)}
            sx={{ minWidth: 44, minHeight: 44 }}
          >
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          <Stack spacing={1.5} sx={{ pt: 0.5 }}>
            {settingsDialog?.mode === 'rate' ? (
              <TextField
                size="small"
                fullWidth
                type="number"
                label="USD / TRY Kuru"
                helperText="TRY ve USD toplam dönüşümlerinde kullanılır (1 – 1000)."
                value={settingsDialog.value}
                onChange={(e) => setSettingsDialog((s) => (s ? { ...s, value: e.target.value } : null))}
                slotProps={{ htmlInput: { min: 1, max: 1000, step: 0.1 } }}
              />
            ) : settingsDialog ? (
              <>
                <TextField
                  size="small"
                  fullWidth
                  type="number"
                  label={settingsDialog.label}
                  helperText={settingsDialog.helper}
                  value={settingsDialog.value}
                  onChange={(e) => setSettingsDialog((s) => (s ? { ...s, value: e.target.value } : null))}
                  slotProps={{ htmlInput: { min: 0, step: 0.01 } }}
                />
                {settingsDialog.companionKey && (
                  <TextField
                    size="small"
                    fullWidth
                    type="number"
                    label={settingsDialog.companionLabel}
                    helperText={settingsDialog.companionHelper}
                    value={settingsDialog.companionValue}
                    onChange={(e) => setSettingsDialog((s) => (s ? { ...s, companionValue: e.target.value } : null))}
                    slotProps={{ htmlInput: { min: 0, step: 0.01 } }}
                  />
                )}
              </>
            ) : null}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 2.5, pb: 2, gap: 1 }}>
          <Button disabled={settingsBusy} onClick={() => setSettingsDialog(null)} sx={{ minHeight: 44 }}>
            Vazgeç
          </Button>
          <Button
            variant="contained"
            disabled={settingsBusy}
            startIcon={settingsBusy ? <CircularProgress size={16} color="inherit" /> : undefined}
            onClick={handleSaveSettings}
            sx={{ minHeight: 44 }}
          >
            Güncelle
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  )
}

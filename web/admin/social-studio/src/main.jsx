import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ThemeProvider } from '@mui/material/styles'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { pinsetTheme } from './theme'
import App from './App'
import './studio.css'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 20_000,
      retry: 1,
      refetchOnWindowFocus: true
    }
  }
})

const THEME_KEY = 'pinset.admin.theme'

function getInitialTheme() {
  try {
    const saved = localStorage.getItem(THEME_KEY)
    if (saved === 'light' || saved === 'dark') return saved
  } catch {
    // ignore storage errors
  }
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'
}

function wireGlobalThemeToggle() {
  const initial = getInitialTheme()
  document.documentElement.dataset.theme = initial

  const syncButtonUi = (mode) => {
    const btn = document.getElementById('theme-toggle')
    if (!btn) return
    btn.setAttribute('aria-label', mode === 'dark' ? 'Açık temaya geç' : 'Koyu temaya geç')
    btn.setAttribute('title', mode === 'dark' ? 'Açık tema' : 'Koyu tema')
    btn.dataset.mode = mode
    const sun = btn.querySelector('[data-icon="sun"]')
    const moon = btn.querySelector('[data-icon="moon"]')
    if (sun) sun.style.display = mode === 'dark' ? 'block' : 'none'
    if (moon) moon.style.display = mode === 'light' ? 'block' : 'none'
  }

  syncButtonUi(initial)

  const btn = document.getElementById('theme-toggle')
  if (btn && !btn.dataset.pinsetWired) {
    btn.dataset.pinsetWired = '1'
    btn.addEventListener('click', () => {
      const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light'
      document.documentElement.dataset.theme = next
      try {
        localStorage.setItem(THEME_KEY, next)
      } catch {
        // ignore
      }
      syncButtonUi(next)
      window.dispatchEvent(new CustomEvent('pinset-theme-change', { detail: { mode: next } }))
    })
  }
}

function mount() {
  wireGlobalThemeToggle()
  const container = document.getElementById('social-mui-root')
  if (!container) return
  if (container.dataset.mounted === '1') return
  container.dataset.mounted = '1'
  createRoot(container).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider
          theme={pinsetTheme}
          defaultMode={getInitialTheme()}
          modeStorageKey={THEME_KEY}
          noSsr
        >
          <App />
        </ThemeProvider>
      </QueryClientProvider>
    </StrictMode>
  )
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', mount)
} else {
  mount()
}

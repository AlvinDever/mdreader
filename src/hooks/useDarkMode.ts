import { useState, useEffect, useCallback } from 'react'
import { getCurrentWindow } from '@tauri-apps/api/window'

type Theme = 'light' | 'dark'

/**
 * Dark mode hook — supports manual toggle and system preference.
 * Persists choice to localStorage. Syncs native window title bar theme.
 */
export function useDarkMode() {
  const [theme, setTheme] = useState<Theme>(() => {
    const stored = localStorage.getItem('mdreader-theme')
    if (stored === 'light' || stored === 'dark') return stored
    // Follow system preference
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  })

  useEffect(() => {
    localStorage.setItem('mdreader-theme', theme)
    document.documentElement.setAttribute('data-theme', theme)
    // Sync native window title bar
    getCurrentWindow().setTheme(theme).catch(() => { /* not in Tauri env */ })
  }, [theme])

  const toggle = useCallback(() => {
    setTheme(prev => (prev === 'light' ? 'dark' : 'light'))
  }, [])

  return { theme, toggle }
}

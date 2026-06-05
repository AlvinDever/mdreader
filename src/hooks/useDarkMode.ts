import { useState, useEffect, useCallback } from 'react'

type Theme = 'light' | 'dark'

/**
 * Dark mode hook — supports manual toggle and system preference.
 * Persists choice to localStorage.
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
  }, [theme])

  const toggle = useCallback(() => {
    setTheme(prev => (prev === 'light' ? 'dark' : 'light'))
  }, [])

  return { theme, toggle }
}

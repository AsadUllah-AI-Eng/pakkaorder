/** Dark (default) / light theme: a `dark` class on <html>, remembered in localStorage. */
import { useEffect, useState } from 'react'

export type Theme = 'dark' | 'light'
const KEY = 'pakkaorder-theme'

/** Saved theme, or dark. localStorage can throw (private mode, blocked storage). */
export function readTheme(): Theme {
  try {
    return localStorage.getItem(KEY) === 'light' ? 'light' : 'dark'
  } catch {
    return 'dark'
  }
}

/** Put the theme on <html> so the CSS tokens switch. */
export function applyTheme(theme: Theme) {
  document.documentElement.classList.toggle('dark', theme === 'dark')
  document.documentElement.style.colorScheme = theme
}

/** Current theme and a setter that applies and remembers it. */
export function useTheme() {
  const [theme, setTheme] = useState<Theme>(readTheme)
  useEffect(() => {
    applyTheme(theme)
    try {
      localStorage.setItem(KEY, theme)
    } catch {
      // Storage blocked: the theme still applies, it is just not remembered.
    }
  }, [theme])
  return [theme, setTheme] as const
}

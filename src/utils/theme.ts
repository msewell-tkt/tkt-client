import { ref } from 'vue'

export type ThemeMode = 'auto' | 'light' | 'dark'

const STORAGE_KEY = 'tkt-theme'
const DARK_CLASS = 'app-dark'

function readStored(): ThemeMode {
  try {
    const value = localStorage.getItem(STORAGE_KEY)
    if (value === 'light' || value === 'dark' || value === 'auto') return value
  } catch {
    // storage unavailable: follow the browser
  }
  return 'auto'
}

export const themeMode = ref<ThemeMode>(readStored())

const query = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null

function apply() {
  const dark = themeMode.value === 'dark' || (themeMode.value === 'auto' && !!query?.matches)
  const root = document.documentElement
  root.classList.toggle(DARK_CLASS, dark)
  root.style.colorScheme = dark ? 'dark' : 'light'
}

/** Applies the saved choice and keeps "auto" in step with the browser. Call once at startup. */
export function initTheme() {
  apply()
  query?.addEventListener('change', apply)
}

export function setThemeMode(mode: ThemeMode) {
  themeMode.value = mode
  try {
    localStorage.setItem(STORAGE_KEY, mode)
  } catch {
    // the choice just won't persist
  }
  apply()
}

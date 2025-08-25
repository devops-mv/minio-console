import { defineStore } from 'pinia'
import { ref, computed, watch } from 'vue'

export type Theme = 'light' | 'dark'

export const useThemeStore = defineStore('theme', () => {
  // Get initial theme from localStorage, default to 'light'
  const getStoredTheme = (): Theme => {
    const stored = localStorage.getItem('minio-console-theme')
    return (stored === 'light' || stored === 'dark') ? stored : 'light'
  }

  const currentTheme = ref<Theme>(getStoredTheme())

  const isDark = computed(() => currentTheme.value === 'dark')
  const isLight = computed(() => currentTheme.value === 'light')

  const setTheme = (theme: Theme) => {
    currentTheme.value = theme
    localStorage.setItem('minio-console-theme', theme)
    applyThemeToDocument(theme)
  }

  const toggleTheme = () => {
    const newTheme: Theme = currentTheme.value === 'light' ? 'dark' : 'light'
    setTheme(newTheme)
  }

  const applyThemeToDocument = (theme: Theme) => {
    const html = document.documentElement
    
    if (theme === 'dark') {
      html.classList.add('dark')
    } else {
      html.classList.remove('dark')
    }
  }

  const initializeTheme = () => {
    applyThemeToDocument(currentTheme.value)
  }

  // Watch for theme changes and persist them
  watch(currentTheme, (newTheme) => {
    localStorage.setItem('minio-console-theme', newTheme)
    applyThemeToDocument(newTheme)
  })

  return {
    currentTheme: computed(() => currentTheme.value),
    isDark,
    isLight,
    setTheme,
    toggleTheme,
    initializeTheme
  }
})

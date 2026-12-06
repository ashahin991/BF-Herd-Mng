import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { DEFAULT_SUB_CATEGORIES } from './constants'
import type { AppSettings } from './types'

const STORAGE_KEY = 'herdbook.settings.v1'

export const defaultSettings: AppSettings = {
  farmName: 'My Dairy Farm',
  currency: 'USD',
  milkUnit: 'L',
  subCategories: [...DEFAULT_SUB_CATEGORIES],
}

/** Fills in missing keys so older saved settings and backups keep working. */
export function normalizeSettings(settings: Partial<AppSettings> | null | undefined): AppSettings {
  const merged = { ...defaultSettings, ...(settings ?? {}) }
  if (!Array.isArray(merged.subCategories)) {
    merged.subCategories = [...defaultSettings.subCategories]
  }
  return merged
}

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return normalizeSettings(null)
    return normalizeSettings(JSON.parse(raw) as Partial<AppSettings>)
  } catch {
    return normalizeSettings(null)
  }
}

export function persistSettings(settings: AppSettings): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
}

interface SettingsContextValue {
  settings: AppSettings
  update: (patch: Partial<AppSettings>) => void
  replace: (settings: AppSettings) => void
}

const SettingsContext = createContext<SettingsContextValue | null>(null)

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<AppSettings>(loadSettings)

  const update = (patch: Partial<AppSettings>) => {
    setSettings((previous) => {
      const next = { ...previous, ...patch }
      persistSettings(next)
      return next
    })
  }

  const replace = (next: AppSettings) => {
    const merged = normalizeSettings(next)
    persistSettings(merged)
    setSettings(merged)
  }

  useEffect(() => {
    document.title = `${settings.farmName || 'HerdBook'} · HerdBook`
  }, [settings.farmName])

  return (
    <SettingsContext.Provider value={{ settings, update, replace }}>
      {children}
    </SettingsContext.Provider>
  )
}

export function useSettings(): SettingsContextValue {
  const context = useContext(SettingsContext)
  if (!context) throw new Error('useSettings must be used inside SettingsProvider')
  return context
}

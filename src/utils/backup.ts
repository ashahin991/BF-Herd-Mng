import { db } from '../db/db'
import { loadSettings, normalizeSettings, persistSettings } from '../settings'
import type { BackupFile } from '../types'

export async function createBackup(): Promise<BackupFile> {
  const [animals, health, breeding, weights, milk, feed, expenses] = await Promise.all([
    db.animals.toArray(),
    db.health.toArray(),
    db.breeding.toArray(),
    db.weights.toArray(),
    db.milk.toArray(),
    db.feed.toArray(),
    db.expenses.toArray(),
  ])

  return {
    app: 'HerdBook',
    version: 1,
    exportedAt: new Date().toISOString(),
    settings: loadSettings(),
    data: { animals, health, breeding, weights, milk, feed, expenses },
  }
}

export async function restoreBackup(text: string): Promise<Record<string, number>> {
  let parsed: BackupFile
  try {
    parsed = JSON.parse(text) as BackupFile
  } catch {
    throw new Error('The selected file is not valid JSON.')
  }

  if (!parsed || parsed.app !== 'HerdBook' || !parsed.data) {
    throw new Error('The selected file is not a HerdBook backup.')
  }

  const data = parsed.data
  const sections: Array<[string, unknown]> = [
    ['animals', data.animals],
    ['health', data.health],
    ['breeding', data.breeding],
    ['weights', data.weights],
    ['milk', data.milk],
    ['feed', data.feed],
    ['expenses', data.expenses],
  ]
  for (const [name, rows] of sections) {
    if (!Array.isArray(rows)) {
      throw new Error(`Backup section "${name}" is missing or invalid.`)
    }
  }

  await db.transaction(
    'rw',
    [db.animals, db.health, db.breeding, db.weights, db.milk, db.feed, db.expenses],
    async () => {
      await db.animals.clear()
      await db.health.clear()
      await db.breeding.clear()
      await db.weights.clear()
      await db.milk.clear()
      await db.feed.clear()
      await db.expenses.clear()

      if (data.animals.length) await db.animals.bulkAdd(data.animals)
      if (data.health.length) await db.health.bulkAdd(data.health)
      if (data.breeding.length) await db.breeding.bulkAdd(data.breeding)
      if (data.weights.length) await db.weights.bulkAdd(data.weights)
      if (data.milk.length) await db.milk.bulkAdd(data.milk)
      if (data.feed.length) await db.feed.bulkAdd(data.feed)
      if (data.expenses.length) await db.expenses.bulkAdd(data.expenses)
    },
  )

  if (parsed.settings) {
    persistSettings(normalizeSettings(parsed.settings))
  }

  return {
    animals: data.animals.length,
    health: data.health.length,
    breeding: data.breeding.length,
    weights: data.weights.length,
    milk: data.milk.length,
    feed: data.feed.length,
    expenses: data.expenses.length,
  }
}

export function toCSV(rows: Array<Record<string, unknown>>): string {
  if (rows.length === 0) return ''
  const headers = Array.from(new Set(rows.flatMap((row) => Object.keys(row))))
  const escape = (value: unknown): string => {
    const text = value === null || value === undefined ? '' : String(value)
    return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
  }
  const lines = [
    headers.join(','),
    ...rows.map((row) => headers.map((header) => escape(row[header])).join(',')),
  ]
  return `\ufeff${lines.join('\r\n')}`
}

export function downloadText(filename: string, text: string, mime = 'text/plain'): void {
  const blob = new Blob([text], { type: `${mime};charset=utf-8` })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function downloadCSV(filename: string, rows: Array<Record<string, unknown>>): void {
  downloadText(filename, toCSV(rows), 'text/csv')
}

export function stamp(): string {
  const now = new Date()
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

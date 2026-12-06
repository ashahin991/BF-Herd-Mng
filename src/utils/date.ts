export function toISODate(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function todayISO(): string {
  return toISODate(new Date())
}

export function parseISO(value: string): Date {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, (month || 1) - 1, day || 1)
}

export function addDays(value: string, days: number): string {
  const date = parseISO(value)
  date.setDate(date.getDate() + days)
  return toISODate(date)
}

export function diffDays(from: string, to: string): number {
  const MS_PER_DAY = 24 * 60 * 60 * 1000
  return Math.round((parseISO(to).getTime() - parseISO(from).getTime()) / MS_PER_DAY)
}

export function formatDate(value?: string): string {
  if (!value) return '—'
  return parseISO(value).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

export function formatDateShort(value?: string): string {
  if (!value) return '—'
  return parseISO(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

export function ageString(birthDate?: string): string {
  if (!birthDate) return '—'
  const birth = parseISO(birthDate)
  const now = new Date()
  let months =
    (now.getFullYear() - birth.getFullYear()) * 12 + (now.getMonth() - birth.getMonth())
  if (now.getDate() < birth.getDate()) months -= 1
  if (months < 0) return '—'
  const years = Math.floor(months / 12)
  const remaining = months % 12
  if (years === 0) return `${remaining} mo`
  if (remaining === 0) return `${years} yr`
  return `${years} yr ${remaining} mo`
}

export function monthKey(value: string): string {
  return value.slice(0, 7)
}

export function monthLabel(key: string): string {
  const [year, month] = key.split('-').map(Number)
  return new Date(year, (month || 1) - 1, 1).toLocaleDateString(undefined, {
    month: 'short',
    year: 'numeric',
  })
}

export function lastNDays(count: number, end = todayISO()): string[] {
  const days: string[] = []
  for (let i = count - 1; i >= 0; i -= 1) days.push(addDays(end, -i))
  return days
}

export function startOfMonth(date = new Date()): string {
  return toISODate(new Date(date.getFullYear(), date.getMonth(), 1))
}

export function startOfYear(date = new Date()): string {
  return `${date.getFullYear()}-01-01`
}

export function inRange(value: string, from?: string, to?: string): boolean {
  if (from && value < from) return false
  if (to && value > to) return false
  return true
}

export function fmtNumber(value: number, digits = 0): string {
  const safe = Number.isFinite(value) ? value : 0
  return new Intl.NumberFormat(undefined, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(safe)
}

export function fmtLiters(value: number, unit = 'L'): string {
  return `${fmtNumber(value, 1)} ${unit}`
}

export function fmtMoney(value: number, currency: string): string {
  const safe = Number.isFinite(value) ? value : 0
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
      maximumFractionDigits: 2,
    }).format(safe)
  } catch {
    return `${currency} ${safe.toFixed(2)}`
  }
}

export function toNumber(value: string | number | undefined | null): number {
  if (value === undefined || value === null || value === '') return 0
  const parsed = typeof value === 'number' ? value : parseFloat(value)
  return Number.isFinite(parsed) ? parsed : 0
}

export function titleCase(value: string): string {
  return value.replace(/_/g, ' ').replace(/\b\w/g, (character) => character.toUpperCase())
}

export function initials(value: string): string {
  return value
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}
